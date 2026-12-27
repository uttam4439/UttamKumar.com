"""Robots.txt policy compliance and anti-bot challenge detection."""

from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

from .config import USER_AGENT
from .http_client import HttpClient


BOT_BLOCK_MARKERS = (
    "attention required! | cloudflare",
    "cf-browser-verification",
    "just a moment...",
    "enable javascript and cookies to continue",
    "g-recaptcha",
    "hcaptcha",
    "turnstile",
    "verify you are human",
    "access denied",
    "bot detection",
    "perimeterx",
    "datadome",
)


@dataclass
class RobotsCheckResult:
    allowed: bool
    robots_url: str
    http_status: int | None
    crawl_delay: float | None
    reason: str


API_PUBLIC_BOARD_ROBOTS_HOST = {
    "api.ashbyhq.com": "jobs.ashbyhq.com",
    "boards-api.greenhouse.io": "boards.greenhouse.io",
    "api.lever.co": "jobs.lever.co",
}


class RobotsPolicyChecker:
    """Caches parsed robots.txt directives per origin for a scrape run."""

    def __init__(self, http_client: HttpClient, user_agent: str = USER_AGENT) -> None:
        self._http = http_client
        self._user_agent = user_agent
        self._cache: dict[str, tuple[RobotFileParser | None, RobotsCheckResult]] = {}

    def check(self, target_url: str) -> RobotsCheckResult:
        parsed = urlparse(target_url)
        host = parsed.netloc.lower()
        robots_host = API_PUBLIC_BOARD_ROBOTS_HOST.get(host, host)
        origin = f"{parsed.scheme.lower()}://{robots_host}"
        robots_url = f"{origin}/robots.txt"

        cached = self._cache.get(origin)
        if cached is not None:
            parser, base_res = cached
            if parser is None:
                return base_res
            allowed = parser.can_fetch(self._user_agent, target_url)
            delay = parser.crawl_delay(self._user_agent)
            return RobotsCheckResult(
                allowed=allowed,
                robots_url=robots_url,
                http_status=base_res.http_status,
                crawl_delay=float(delay) if delay is not None else None,
                reason="Allowed by robots.txt" if allowed else "Disallowed by robots.txt",
            )

        resp = self._http.get(robots_url, allow_redirects=True, use_cache=True)
        if resp.error:
            # Conservative fail-open when robots.txt times out? Better: treat network error cleanly
            res = RobotsCheckResult(
                allowed=False,
                robots_url=robots_url,
                http_status=resp.status_code,
                crawl_delay=None,
                reason=f"Could not verify robots.txt ({resp.error})",
            )
            self._cache[origin] = (None, res)
            return res

        if resp.status_code in (401, 403):
            res = RobotsCheckResult(
                allowed=False,
                robots_url=robots_url,
                http_status=resp.status_code,
                crawl_delay=None,
                reason=f"robots.txt restricted (HTTP {resp.status_code})",
            )
            self._cache[origin] = (None, res)
            return res

        if resp.status_code == 404 or resp.status_code >= 400 or not resp.text.strip():
            # Standard RFC 9309: missing robots.txt imposes no crawl disallow rules
            res = RobotsCheckResult(
                allowed=True,
                robots_url=robots_url,
                http_status=resp.status_code,
                crawl_delay=None,
                reason=f"No restrictive robots.txt (HTTP {resp.status_code})",
            )
            self._cache[origin] = (None, res)
            return res

        parser = RobotFileParser()
        parser.set_url(robots_url)
        parser.parse(resp.text.splitlines())

        allowed = parser.can_fetch(self._user_agent, target_url)
        delay = parser.crawl_delay(self._user_agent)
        res = RobotsCheckResult(
            allowed=allowed,
            robots_url=robots_url,
            http_status=resp.status_code,
            crawl_delay=float(delay) if delay is not None else None,
            reason="Allowed by robots.txt" if allowed else "Disallowed by robots.txt",
        )
        self._cache[origin] = (parser, res)
        return res


def detect_anti_bot_restriction(status_code: int | None, body: str | None) -> str | None:
    """Detect WAF / CAPTCHA / login walls cleanly without ever attempting bypass."""
    if status_code in (401, 403, 407, 429):
        return f"Access restricted by server or bot protection (HTTP {status_code})"
    lower_body = (body or "")[:20000].lower()
    for marker in BOT_BLOCK_MARKERS:
        if marker in lower_body:
            return f"Anti-bot or CAPTCHA challenge detected ({marker})"
    return None
