"""Rate-limited, retry-aware, SSRF-safe HTTP client for background discovery & verification."""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urljoin, urlparse

import requests

from .config import (
    DEFAULT_MAX_REDIRECTS,
    DEFAULT_MAX_RETRIES,
    DEFAULT_RATE_LIMIT_SECONDS,
    DEFAULT_TIMEOUT_SECONDS,
    USER_AGENT,
    is_safe_public_url,
)


@dataclass
class HttpResponseData:
    url: str
    final_url: str
    status_code: int | None
    headers: dict[str, str] = field(default_factory=dict)
    text: str = ""
    redirect_chain: list[dict[str, Any]] = field(default_factory=list)
    error: str | None = None
    elapsed_ms: int = 0


class HttpClient:
    """Safe HTTP transport with per-domain throttling, retries, redirect capture, and URL validation."""

    def __init__(
        self,
        timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
        max_retries: int = DEFAULT_MAX_RETRIES,
        rate_limit_seconds: float = DEFAULT_RATE_LIMIT_SECONDS,
        max_redirects: int = DEFAULT_MAX_REDIRECTS,
        user_agent: str = USER_AGENT,
        session: requests.Session | None = None,
    ) -> None:
        self.timeout_seconds = timeout_seconds
        self.max_retries = max_retries
        self.rate_limit_seconds = rate_limit_seconds
        self.max_redirects = max_redirects
        self.user_agent = user_agent
        self._session = session or requests.Session()
        self._last_domain_request_ts: dict[str, float] = {}
        self._response_cache: dict[str, HttpResponseData] = {}

    def _throttle_domain(self, url: str, min_delay: float | None = None) -> None:
        host = (urlparse(url).hostname or "").lower()
        if not host:
            return
        delay = max(self.rate_limit_seconds, min_delay or 0.0)
        if delay <= 0:
            return
        now = time.monotonic()
        last = self._last_domain_request_ts.get(host)
        if last is not None:
            wait = delay - (now - last)
            if wait > 0:
                time.sleep(min(wait, 5.0))
        self._last_domain_request_ts[host] = time.monotonic()

    def get(
        self,
        url: str,
        *,
        allow_redirects: bool = True,
        use_cache: bool = False,
        min_delay: float | None = None,
        accept: str = "text/html,application/xhtml+xml,application/json,application/xml;q=0.9,*/*;q=0.8",
    ) -> HttpResponseData:
        if use_cache and url in self._response_cache:
            return self._response_cache[url]

        safe, reason = is_safe_public_url(url)
        if not safe:
            return HttpResponseData(url=url, final_url=url, status_code=None, error=reason)

        headers = {
            "User-Agent": self.user_agent,
            "Accept": accept,
            "Accept-Language": "en-US,en;q=0.9",
        }

        last_err: str | None = None
        for attempt in range(self.max_retries + 1):
            start = time.monotonic()
            current_url = url
            chain: list[dict[str, Any]] = []
            try:
                for hop in range(self.max_redirects + 1):
                    self._throttle_domain(current_url, min_delay=min_delay)
                    resp = self._session.get(
                        current_url,
                        headers=headers,
                        timeout=(min(4.0, self.timeout_seconds), self.timeout_seconds),
                        allow_redirects=False,
                        stream=True,
                    )
                    if resp.is_redirect and allow_redirects and hop < self.max_redirects:
                        loc = resp.headers.get("Location", "").strip()
                        resp.close()
                        next_url = urljoin(current_url, loc) if loc else ""
                        chain.append(
                            {
                                "url": current_url,
                                "status": resp.status_code,
                                "location": next_url or None,
                            }
                        )
                        next_safe, next_reason = is_safe_public_url(next_url)
                        if not next_safe:
                            result = HttpResponseData(
                                url=url,
                                final_url=next_url or current_url,
                                status_code=resp.status_code,
                                headers={k.lower(): v for k, v in resp.headers.items()},
                                redirect_chain=chain,
                                error=f"Unsafe redirect blocked: {next_reason}",
                                elapsed_ms=int((time.monotonic() - start) * 1000),
                            )
                            return result
                        current_url = next_url
                        continue

                    elapsed_ms = int((time.monotonic() - start) * 1000)
                    # Retry transient 5xx only
                    if resp.status_code in (500, 502, 503, 504) and attempt < self.max_retries:
                        resp.close()
                        last_err = f"Transient HTTP {resp.status_code}"
                        time.sleep(0.5 * (attempt + 1))
                        break

                    # Read bounded body (higher limit for structured JSON ATS feeds vs HTML pages)
                    ctype = (resp.headers.get("content-type") or "").lower()
                    max_bytes = 20_000_000 if ("json" in ctype or "json" in accept) else 450_000
                    chunks: list[bytes] = []
                    total_bytes = 0
                    read_deadline = time.monotonic() + self.timeout_seconds + 15.0
                    try:
                        for chunk in resp.iter_content(chunk_size=32768):
                            if not chunk:
                                continue
                            chunks.append(chunk)
                            total_bytes += len(chunk)
                            if total_bytes >= max_bytes or time.monotonic() > read_deadline:
                                break
                    finally:
                        resp.close()

                    encoding = resp.encoding or resp.apparent_encoding or "utf-8"
                    text_body = b"".join(chunks).decode(encoding, errors="replace")

                    result = HttpResponseData(
                        url=url,
                        final_url=current_url,
                        status_code=resp.status_code,
                        headers={k.lower(): v for k, v in resp.headers.items()},
                        text=text_body,
                        redirect_chain=chain,
                        error=None,
                        elapsed_ms=elapsed_ms,
                    )
                    if use_cache:
                        self._response_cache[url] = result
                    return result

                else:
                    return HttpResponseData(
                        url=url,
                        final_url=current_url,
                        status_code=None,
                        redirect_chain=chain,
                        error="Exceeded maximum redirect hops",
                        elapsed_ms=int((time.monotonic() - start) * 1000),
                    )
            except requests.Timeout:
                last_err = "Request timed out"
            except requests.RequestException as exc:
                last_err = f"Network error: {type(exc).__name__}"

            if attempt < self.max_retries:
                time.sleep(0.4 * (attempt + 1))

        return HttpResponseData(
            url=url,
            final_url=url,
            status_code=None,
            error=last_err or "Request failed",
        )
