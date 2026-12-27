"""Configuration, URL safety, and domain utilities for Opportunity Finder scraper."""

from __future__ import annotations

import ipaddress
import os
import re
from urllib.parse import urlparse, urlunparse

USER_AGENT = os.environ.get(
    "OF_SCRAPER_USER_AGENT",
    "OpportunityFinderBot/1.0 (+https://opportunityfinder.tech/about)",
)

DEFAULT_TIMEOUT_SECONDS = float(os.environ.get("OF_SCRAPER_TIMEOUT_SEC", "12"))
DEFAULT_MAX_RETRIES = int(os.environ.get("OF_SCRAPER_MAX_RETRIES", "2"))
DEFAULT_RATE_LIMIT_SECONDS = float(os.environ.get("OF_SCRAPER_RATE_LIMIT_SEC", "1.1"))
DEFAULT_MAX_REDIRECTS = 5
DEFAULT_MAX_JOBS_PER_SOURCE = int(os.environ.get("OF_MAX_JOBS_PER_SOURCE", "40"))

# Recognized public ATS domains whose official APIs / career boards are authorized destinations
TRUSTED_ATS_HOST_SUFFIXES = (
    "greenhouse.io",
    "boards-api.greenhouse.io",
    "job-boards.greenhouse.io",
    "lever.co",
    "jobs.lever.co",
    "api.lever.co",
    "ashbyhq.com",
    "jobs.ashbyhq.com",
    "api.ashbyhq.com",
    "smartrecruiters.com",
    "careers.smartrecruiters.com",
    "workable.com",
    "apply.workable.com",
    "myworkdayjobs.com",
    "myworkday.com",
    "icims.com",
    "taleo.net",
    "successfactors.com",
    "successfactors.eu",
    "bamboohr.com",
    "recruitee.com",
    "pinpointhq.com",
    "rippling.com",
    "workday.com",
    "darwinbox.in",
    "darwinbox.com",
    "keka.com",
    "zohorecruit.com",
    "zohorecruit.in",
    "turbohire.co",
    "eightfold.ai",
    "phenompeople.com",
    "avature.net",
    "jobvite.com",
    "oraclecloud.com",
    "breezy.hr",
    "jazzhr.com",
    "dayforcehcm.com",
    "ultipro.com",
    "adp.com",
)

MULTI_PART_TLDS = {
    "co.in",
    "org.in",
    "net.in",
    "ac.in",
    "edu.in",
    "gov.in",
    "co.uk",
    "org.uk",
    "ac.uk",
    "com.au",
    "net.au",
    "org.au",
    "co.jp",
    "ne.jp",
    "or.jp",
    "com.sg",
    "com.br",
    "co.za",
    "co.nz",
    "com.mx",
    "com.cn",
    "co.kr",
    "co.id",
    "com.my",
    "com.ph",
    "com.tr",
    "com.pl",
    "com.ua",
}

SUSPICIOUS_URL_SHORTENERS = {
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "goo.gl",
    "ow.ly",
    "is.gd",
    "rb.gy",
    "shorturl.at",
    "cutt.ly",
    "forms.gle",
}


def strip_www(hostname: str) -> str:
    host = (hostname or "").strip().lower().rstrip(".")
    for prefix in ("www.", "careers.", "jobs.", "boards.", "apply.", "hire."):
        if host.startswith(prefix) and len(host) > len(prefix) + 3:
            return host[len(prefix) :]
    return host


def get_root_domain(hostname_or_url: str) -> str:
    """Return PSL-aware root domain (e.g., careers.infosys.co.in -> infosys.co.in)."""
    raw = (hostname_or_url or "").strip()
    if "://" in raw:
        host = urlparse(raw).hostname or ""
    else:
        host = raw.split("/")[0].split(":")[0]
    host = host.lower().rstrip(".")
    if not host:
        return ""
    if host.startswith("www."):
        host = host[4:]
    parts = [p for p in host.split(".") if p]
    if len(parts) <= 2:
        return host
    last_two = ".".join(parts[-2:])
    if last_two in MULTI_PART_TLDS and len(parts) >= 3:
        return ".".join(parts[-3:])
    return last_two


def is_trusted_ats_domain(hostname: str) -> bool:
    host = (hostname or "").strip().lower().rstrip(".")
    if not host:
        return False
    return any(host == suffix or host.endswith(f".{suffix}") for suffix in TRUSTED_ATS_HOST_SUFFIXES)


def is_safe_public_url(url: str) -> tuple[bool, str | None]:
    """Validate HTTP(S) URL syntax and reject localhost / private-network / raw-IP SSRF targets."""
    if not url or not isinstance(url, str):
        return False, "Missing URL"
    trimmed = url.strip()
    try:
        parsed = urlparse(trimmed)
    except Exception:
        return False, "Malformed URL"

    if parsed.scheme.lower() not in ("http", "https"):
        return False, f"Disallowed scheme: {parsed.scheme or 'none'}"

    host = (parsed.hostname or "").strip().lower()
    if not host:
        return False, "Missing hostname"

    if host in ("localhost", "localhost.localdomain") or host.endswith((".local", ".internal", ".localhost")):
        return False, "Internal hostname blocked"

    try:
        ip = ipaddress.ip_address(host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
            return False, "Private or reserved IP blocked"
        return False, "Bare IP URL rejected for safety"
    except ValueError:
        pass

    if "." not in host:
        return False, "Non-FQDN hostname rejected"

    return True, None


def canonicalize_url(url: str) -> str:
    """Normalize HTTP URL consistently (strip fragments & tracking params, keep meaningful query)."""
    parsed = urlparse((url or "").strip())
    scheme = (parsed.scheme or "https").lower()
    netloc = (parsed.netloc or "").lower()
    path = parsed.path or "/"
    if len(path) > 1 and path.endswith("/"):
        path = path.rstrip("/")
    query = re.sub(r"(?:^|&)utm_[^=]+=[^&]*", "", parsed.query).lstrip("&")
    return urlunparse((scheme, netloc, path, "", query, ""))
