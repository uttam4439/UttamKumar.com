"""Official Career Source discovery and ATS feed detection from company portals."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urljoin, urlparse

from .config import canonicalize_url, get_root_domain, is_safe_public_url
from .http_client import HttpClient
from .robots import RobotsPolicyChecker, detect_anti_bot_restriction


@dataclass
class DiscoveredSource:
    company_id: str
    source_url: str
    canonical_domain: str
    source_type: str
    ats_provider: str | None = None
    ats_board_slug: str | None = None
    robots_allowed: bool | None = None
    support_status: str = "pending"
    http_status: int | None = None
    failure_reason: str | None = None
    discovered_from_url: str | None = None
    priority_score: int = 50
    metadata: dict[str, Any] = field(default_factory=dict)


ATS_PATTERNS: list[tuple[str, str, re.Pattern[str], Any]] = [
    (
        "greenhouse_api",
        "greenhouse",
        re.compile(
            r"https?://(?:boards(?:-api)?|job-boards)\.greenhouse\.io/(?:embed/job_board\?for=|v1/boards/)?([a-zA-Z0-9_-]+)",
            re.I,
        ),
        lambda slug: f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true",
    ),
    (
        "lever_api",
        "lever",
        re.compile(r"https?://(?:jobs|api)\.lever\.co/(?:v0/postings/)?([a-zA-Z0-9_.-]+)", re.I),
        lambda slug: f"https://api.lever.co/v0/postings/{slug}?mode=json",
    ),
    (
        "ashby_api",
        "ashby",
        re.compile(r"https?://(?:jobs|api)\.ashbyhq\.com/(?:posting-api/job-board/)?([a-zA-Z0-9_.-]+)", re.I),
        lambda slug: f"https://api.ashbyhq.com/posting-api/job-board/{slug}",
    ),
    (
        "smartrecruiters_api",
        "smartrecruiters",
        re.compile(r"https?://careers\.smartrecruiters\.com/([a-zA-Z0-9_.-]+)", re.I),
        lambda slug: f"https://api.smartrecruiters.com/v1/companies/{slug}/postings?limit=50",
    ),
    (
        "workable_api",
        "workable",
        re.compile(r"https?://apply\.workable\.com/([a-zA-Z0-9_.-]+)", re.I),
        lambda slug: f"https://apply.workable.com/api/v3/accounts/{slug}/jobs",
    ),
]


IGNORED_ATS_SLUGS = {"embed", "v1", "v0", "api", "postings", "posting-api", "job-board", "boards", "favicon.ico", "assets", "static"}


def detect_ats_from_url(url: str) -> tuple[str, str, str, str] | None:
    """Return (source_type, provider, slug, api_url) when URL points to a supported ATS board."""
    for source_type, provider, pattern, builder in ATS_PATTERNS:
        m = pattern.search(url or "")
        if not m:
            continue
        slug = (m.group(1) or "").strip("/").split("?")[0].split("/")[0]
        if not slug or slug.lower() in IGNORED_ATS_SLUGS:
            continue
        return source_type, provider, slug, builder(slug)
    return None


def _html_has_jsonld_job_posting(html_text: str) -> bool:
    for m in re.finditer(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>([\s\S]*?)</script>', html_text, re.I):
        raw = m.group(1).strip()
        if not raw:
            continue
        try:
            data = json.loads(raw)
        except Exception:
            if "JobPosting" in raw:
                return True
            continue
        stack = data if isinstance(data, list) else [data]
        while stack:
            item = stack.pop()
            if isinstance(item, dict):
                t = item.get("@type")
                if t == "JobPosting" or (isinstance(t, list) and "JobPosting" in t):
                    return True
                for val in item.values():
                    if isinstance(val, (dict, list)):
                        stack.append(val)
            elif isinstance(item, list):
                stack.extend(item)
    return False


def _detect_rss_feed_url(base_url: str, html_text: str) -> str | None:
    for m in re.finditer(
        r'<link[^>]+type=["\']application/(?:rss|atom)\+xml["\'][^>]*href=["\']([^"\']+)["\']',
        html_text,
        re.I,
    ):
        href = urljoin(base_url, m.group(1).strip())
        safe, _ = is_safe_public_url(href)
        if safe and ("job" in href.lower() or "career" in href.lower() or "feed" in href.lower()):
            return canonicalize_url(href)
    return None


def discover_career_sources_for_company(
    company: dict[str, Any],
    http_client: HttpClient,
    robots_checker: RobotsPolicyChecker,
) -> list[DiscoveredSource]:
    """Inspect a company's official careers_url safely and return validated career sources."""
    company_id = str(company["id"])
    careers_url = (company.get("careers_url") or company.get("careersUrl") or "").strip()
    safe, err = is_safe_public_url(careers_url)
    if not safe:
        return []

    canon_careers = canonicalize_url(careers_url)
    careers_host = (urlparse(canon_careers).hostname or "").lower()
    official_root = get_root_domain(careers_host)

    # 1. Check if the company's listed careers_url itself is already a direct ATS feed
    direct_ats = detect_ats_from_url(canon_careers)
    if direct_ats:
        src_type, provider, slug, api_url = direct_ats
        robots_res = robots_checker.check(api_url)
        return [
            DiscoveredSource(
                company_id=company_id,
                source_url=api_url,
                canonical_domain=urlparse(api_url).hostname or careers_host,
                source_type=src_type,
                ats_provider=provider,
                ats_board_slug=slug,
                robots_allowed=robots_res.allowed,
                support_status="supported" if robots_res.allowed else "restricted",
                http_status=robots_res.http_status,
                failure_reason=None if robots_res.allowed else robots_res.reason,
                discovered_from_url=canon_careers,
                priority_score=85,
            )
        ]

    # 2. Check robots.txt on corporate career page before fetching HTML
    robots_res = robots_checker.check(canon_careers)
    if not robots_res.allowed:
        return [
            DiscoveredSource(
                company_id=company_id,
                source_url=canon_careers,
                canonical_domain=official_root or careers_host,
                source_type="official_career_page",
                robots_allowed=False,
                support_status="restricted",
                http_status=robots_res.http_status,
                failure_reason=robots_res.reason,
                discovered_from_url=canon_careers,
                priority_score=20,
            )
        ]

    # 3. Fetch official career landing page and inspect links / scripts / JSON-LD / RSS
    resp = http_client.get(canon_careers, allow_redirects=True, min_delay=robots_res.crawl_delay)
    if resp.error:
        return [
            DiscoveredSource(
                company_id=company_id,
                source_url=canon_careers,
                canonical_domain=official_root or careers_host,
                source_type="official_career_page",
                robots_allowed=True,
                support_status="needs_review",
                http_status=resp.status_code,
                failure_reason=resp.error,
                discovered_from_url=canon_careers,
                priority_score=30,
            )
        ]

    restriction = detect_anti_bot_restriction(resp.status_code, resp.text)
    if restriction:
        return [
            DiscoveredSource(
                company_id=company_id,
                source_url=canon_careers,
                canonical_domain=official_root or careers_host,
                source_type="official_career_page",
                robots_allowed=True,
                support_status="restricted",
                http_status=resp.status_code,
                failure_reason=restriction,
                discovered_from_url=canon_careers,
                priority_score=35,
            )
        ]

    if resp.status_code and resp.status_code >= 400:
        return [
            DiscoveredSource(
                company_id=company_id,
                source_url=canon_careers,
                canonical_domain=official_root or careers_host,
                source_type="official_career_page",
                robots_allowed=True,
                support_status="needs_review",
                http_status=resp.status_code,
                failure_reason=f"Official career page returned HTTP {resp.status_code}",
                discovered_from_url=canon_careers,
                priority_score=25,
            )
        ]

    html_body = resp.text or ""
    final_url = canonicalize_url(resp.final_url or canon_careers)
    discovered: list[DiscoveredSource] = []
    seen_urls: set[str] = set()

    # Scan HTML content (links, iframes, embedded JS widgets) for official ATS feeds linked from this official corporate page
    candidate_strings = re.findall(r"https?://[^\s\"'<>\\)]+", html_body)
    raw_ats_hits: list[tuple[str, str, str, str, str]] = []
    for raw_link in candidate_strings:
        ats_hit = detect_ats_from_url(raw_link)
        if not ats_hit:
            continue
        src_type, provider, slug, api_url = ats_hit
        if api_url in seen_urls:
            continue
        seen_urls.add(api_url)
        raw_ats_hits.append((src_type, provider, slug, api_url, raw_link))

    filtered_ats_hits = [
        hit for hit in raw_ats_hits
        if not any(
            other[1] == hit[1]
            and other[2] != hit[2]
            and other[2].startswith(hit[2])
            for other in raw_ats_hits
        )
    ]

    for src_type, provider, slug, api_url, raw_link in filtered_ats_hits:
        ats_robots = robots_checker.check(api_url)
        discovered.append(
            DiscoveredSource(
                company_id=company_id,
                source_url=api_url,
                canonical_domain=urlparse(api_url).hostname or "",
                source_type=src_type,
                ats_provider=provider,
                ats_board_slug=slug,
                robots_allowed=ats_robots.allowed,
                support_status="supported" if ats_robots.allowed else "restricted",
                http_status=resp.status_code,
                failure_reason=None if ats_robots.allowed else ats_robots.reason,
                discovered_from_url=final_url,
                priority_score=90,
                metadata={"linked_from": final_url, "original_ats_link": raw_link[:250]},
            )
        )

    if _html_has_jsonld_job_posting(html_body) and final_url not in seen_urls:
        seen_urls.add(final_url)
        discovered.append(
            DiscoveredSource(
                company_id=company_id,
                source_url=final_url,
                canonical_domain=get_root_domain(final_url) or careers_host,
                source_type="jsonld_career_page",
                ats_provider="corporate_jsonld",
                robots_allowed=True,
                support_status="supported",
                http_status=resp.status_code,
                discovered_from_url=canon_careers,
                priority_score=85,
            )
        )

    rss_url = _detect_rss_feed_url(final_url, html_body)
    if rss_url and rss_url not in seen_urls:
        seen_urls.add(rss_url)
        discovered.append(
            DiscoveredSource(
                company_id=company_id,
                source_url=rss_url,
                canonical_domain=get_root_domain(rss_url) or careers_host,
                source_type="public_job_feed",
                ats_provider="rss_xml",
                robots_allowed=robots_checker.check(rss_url).allowed,
                support_status="supported",
                http_status=resp.status_code,
                discovered_from_url=final_url,
                priority_score=80,
            )
        )

    if not discovered:
        # Keep official corporate career page registered cleanly as corporate HTML / JS portal
        discovered.append(
            DiscoveredSource(
                company_id=company_id,
                source_url=final_url,
                canonical_domain=get_root_domain(final_url) or careers_host,
                source_type="official_career_page",
                ats_provider="corporate_html",
                robots_allowed=True,
                support_status="supported",
                http_status=resp.status_code,
                discovered_from_url=canon_careers,
                priority_score=55,
            )
        )

    return discovered
