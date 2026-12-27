"""Independent Opportunity & Source Verification Engine (VERIFIED, NEEDS_RECHECK, CLOSED, UNVERIFIED)."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
import re
from typing import Any
from urllib.parse import urlparse

from .config import (
    SUSPICIOUS_URL_SHORTENERS,
    get_root_domain,
    is_safe_public_url,
    is_trusted_ats_domain,
)
from .http_client import HttpClient
from .robots import detect_anti_bot_restriction


CLOSED_PAGE_MARKERS = (
    "this job has been closed",
    "this position has been filled",
    "position is no longer available",
    "no longer accepting applications",
    "job posting has expired",
    "requisition is closed",
    "sorry, we couldn't find that job",
    "the job you are looking for is no longer open",
    "job not found",
)

NOT_A_JOB_PAGE_MARKERS = (
    "sign in to continue",
    "create an account to view",
)


@dataclass
class VerificationVerdict:
    status: str  # 'VERIFIED' | 'NEEDS_RECHECK' | 'CLOSED' | 'UNVERIFIED'
    ownership_verified: bool
    listing_present: bool | None
    expired: bool
    apply_url_reachable: bool | None
    http_status: int | None
    final_url: str | None
    redirect_chain: list[dict[str, Any]] = field(default_factory=list)
    reason: str = ""
    evidence: dict[str, Any] = field(default_factory=dict)


def _parse_iso_datetime(value: str | None) -> datetime | None:
    if not value:
        return None
    raw = value.strip()
    if raw.endswith("Z"):
        raw = raw[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(raw)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def _normalized_brand_label(name: str | None) -> str:
    return re.sub(r"[^a-z0-9]+", "", (name or "").lower())


def verify_source_ownership(
    *,
    company_careers_url: str,
    original_source_url: str,
    official_application_url: str,
    company_name: str | None = None,
    discovered_from_official_site: bool = False,
) -> tuple[bool, str]:
    """Ensure source and application URL belong to the corporate domain or an officially linked ATS."""
    safe_src, err_src = is_safe_public_url(original_source_url)
    if not safe_src:
        return False, f"Unsafe source URL: {err_src}"

    safe_app, err_app = is_safe_public_url(official_application_url)
    if not safe_app:
        return False, f"Unsafe application URL: {err_app}"

    app_host = (urlparse(official_application_url).hostname or "").lower()
    src_host = (urlparse(original_source_url).hostname or "").lower()
    if app_host in SUSPICIOUS_URL_SHORTENERS or src_host in SUSPICIOUS_URL_SHORTENERS:
        return False, f"Shortened or third-party form host rejected ({app_host})"

    official_root = get_root_domain(company_careers_url)
    src_root = get_root_domain(src_host)
    app_root = get_root_domain(app_host)
    app_brand = app_root.split(".")[0] if app_root else ""
    norm_company = _normalized_brand_label(company_name)

    src_is_corporate = bool(official_root and src_root == official_root)
    src_is_trusted_ats = is_trusted_ats_domain(src_host) and (
        discovered_from_official_site or official_root == src_root or is_trusted_ats_domain(urlparse(company_careers_url).hostname or "")
    )

    if not (src_is_corporate or src_is_trusted_ats):
        return False, f"Source domain {src_root} does not match official domain {official_root}"

    app_is_corporate = bool(official_root and app_root == official_root)
    app_is_same_src = app_root == src_root
    app_is_trusted_ats = is_trusted_ats_domain(app_host) and (src_is_corporate or src_is_trusted_ats)
    app_matches_company_brand = bool(
        norm_company
        and len(norm_company) >= 3
        and app_brand == norm_company
        and src_is_trusted_ats
    )

    if not (app_is_corporate or app_is_same_src or app_is_trusted_ats or app_matches_company_brand):
        return False, f"Application destination {app_root} points outside official company/ATS domains"

    return True, "Ownership verified against corporate career portal or linked official ATS"


def verify_opportunity_listing(
    *,
    company_careers_url: str,
    original_source_url: str,
    official_application_url: str,
    title: str,
    company_name: str | None = None,
    application_deadline: str | None = None,
    source_type: str = "",
    discovered_from_official_site: bool = True,
    http_client: HttpClient | None = None,
    live_check_url: bool = True,
) -> VerificationVerdict:
    """Independently check ownership, expiry, redirect safety, and active listing presence."""
    now = datetime.now(timezone.utc)
    deadline_dt = _parse_iso_datetime(application_deadline)
    if deadline_dt is not None and deadline_dt <= now:
        return VerificationVerdict(
            status="CLOSED",
            ownership_verified=False,
            listing_present=False,
            expired=True,
            apply_url_reachable=None,
            http_status=None,
            final_url=official_application_url,
            reason=f"Application deadline ({application_deadline}) has passed",
            evidence={"deadline": application_deadline},
        )

    owned, ownership_reason = verify_source_ownership(
        company_careers_url=company_careers_url,
        original_source_url=original_source_url,
        official_application_url=official_application_url,
        company_name=company_name,
        discovered_from_official_site=discovered_from_official_site,
    )
    if not owned:
        return VerificationVerdict(
            status="UNVERIFIED",
            ownership_verified=False,
            listing_present=None,
            expired=False,
            apply_url_reachable=None,
            http_status=None,
            final_url=official_application_url,
            reason=ownership_reason,
            evidence={"ownership_reason": ownership_reason},
        )

    if not live_check_url or http_client is None:
        return VerificationVerdict(
            status="NEEDS_RECHECK",
            ownership_verified=True,
            listing_present=None,
            expired=False,
            apply_url_reachable=None,
            http_status=None,
            final_url=official_application_url,
            reason="Ownership passed; live destination verification skipped",
            evidence={"ownership_reason": ownership_reason},
        )

    resp = http_client.get(official_application_url, allow_redirects=True, use_cache=True)
    if resp.error:
        lower_err = resp.error.lower()
        if "unsafe redirect" in lower_err:
            return VerificationVerdict(
                status="UNVERIFIED",
                ownership_verified=False,
                listing_present=False,
                expired=False,
                apply_url_reachable=False,
                http_status=resp.status_code,
                final_url=resp.final_url,
                redirect_chain=resp.redirect_chain,
                reason=resp.error,
                evidence={"error": resp.error},
            )
        return VerificationVerdict(
            status="NEEDS_RECHECK",
            ownership_verified=True,
            listing_present=None,
            expired=False,
            apply_url_reachable=False,
            http_status=resp.status_code,
            final_url=resp.final_url,
            redirect_chain=resp.redirect_chain,
            reason=f"Could not verify listing URL cleanly ({resp.error})",
            evidence={"error": resp.error},
        )

    final_url = resp.final_url or official_application_url
    final_host = (urlparse(final_url).hostname or "").lower()
    final_root = get_root_domain(final_host)
    official_root = get_root_domain(company_careers_url)
    final_brand = final_root.split(".")[0] if final_root else ""
    norm_company = _normalized_brand_label(company_name)
    src_is_trusted_ats = is_trusted_ats_domain(urlparse(original_source_url).hostname or "")
    matches_company_brand = bool(norm_company and len(norm_company) >= 3 and final_brand == norm_company and src_is_trusted_ats)

    # Reject unexpected redirects to unrelated non-ATS external domains or shorteners
    if final_host in SUSPICIOUS_URL_SHORTENERS or (
        final_root != official_root and not is_trusted_ats_domain(final_host) and not matches_company_brand
    ):
        return VerificationVerdict(
            status="UNVERIFIED",
            ownership_verified=False,
            listing_present=False,
            expired=False,
            apply_url_reachable=True,
            http_status=resp.status_code,
            final_url=final_url,
            redirect_chain=resp.redirect_chain,
            reason=f"Application URL redirected unexpectedly to unverified domain {final_root}",
            evidence={"redirect_chain": resp.redirect_chain, "final_domain": final_root},
        )

    if resp.status_code in (404, 410):
        return VerificationVerdict(
            status="CLOSED",
            ownership_verified=True,
            listing_present=False,
            expired=True,
            apply_url_reachable=False,
            http_status=resp.status_code,
            final_url=final_url,
            redirect_chain=resp.redirect_chain,
            reason=f"Official listing returned HTTP {resp.status_code} (removed or closed)",
            evidence={"http_status": resp.status_code},
        )

    restriction = detect_anti_bot_restriction(resp.status_code, resp.text)
    if restriction:
        # For public official ATS feeds (Greenhouse/Lever/Ashby APIs), the listing came directly from their JSON API;
        # still, if the hosted apply URL itself blocks verification, treat carefully:
        # Section 8: never mark blocked website as empty; mark NEEDS_RECHECK cleanly.
        return VerificationVerdict(
            status="NEEDS_RECHECK",
            ownership_verified=True,
            listing_present=None,
            expired=False,
            apply_url_reachable=False,
            http_status=resp.status_code,
            final_url=final_url,
            redirect_chain=resp.redirect_chain,
            reason=restriction,
            evidence={"restriction": restriction, "http_status": resp.status_code},
        )

    if resp.status_code and resp.status_code >= 500:
        return VerificationVerdict(
            status="NEEDS_RECHECK",
            ownership_verified=True,
            listing_present=None,
            expired=False,
            apply_url_reachable=False,
            http_status=resp.status_code,
            final_url=final_url,
            redirect_chain=resp.redirect_chain,
            reason=f"Temporary upstream HTTP {resp.status_code}",
            evidence={"http_status": resp.status_code},
        )

    body_lower = (resp.text or "").lower()
    for marker in CLOSED_PAGE_MARKERS:
        if marker in body_lower:
            return VerificationVerdict(
                status="CLOSED",
                ownership_verified=True,
                listing_present=False,
                expired=True,
                apply_url_reachable=True,
                http_status=resp.status_code,
                final_url=final_url,
                redirect_chain=resp.redirect_chain,
                reason=f"Closed indicator found on destination page ({marker})",
                evidence={"closed_marker": marker, "http_status": resp.status_code},
            )

    for marker in NOT_A_JOB_PAGE_MARKERS:
        if marker in body_lower and title.lower()[:12] not in body_lower:
            return VerificationVerdict(
                status="NEEDS_RECHECK",
                ownership_verified=True,
                listing_present=None,
                expired=False,
                apply_url_reachable=True,
                http_status=resp.status_code,
                final_url=final_url,
                redirect_chain=resp.redirect_chain,
                reason=f"Destination requires sign-in or interactive rendering ({marker})",
                evidence={"http_status": resp.status_code, "marker": marker},
            )

    # Check positive content signal (NOT HTTP 200 alone!)
    title_words = [w for w in re.findall(r"[a-z0-9]{3,}", title.lower()) if w not in ("and", "for", "with", "the")]
    matched_words = sum(1 for w in title_words[:5] if w in body_lower)
    has_apply_signal = any(k in body_lower for k in ("apply", "jobposting", "greenhouse", "lever", "ashby", "qualifications", "responsibilities"))

    if resp.status_code == 200 and (matched_words >= 1 or has_apply_signal or source_type in ("greenhouse_api", "lever_api", "ashby_api")):
        return VerificationVerdict(
            status="VERIFIED",
            ownership_verified=True,
            listing_present=True,
            expired=False,
            apply_url_reachable=True,
            http_status=resp.status_code,
            final_url=final_url,
            redirect_chain=resp.redirect_chain,
            reason="Ownership, active listing presence, and official apply destination confirmed",
            evidence={
                "http_status": resp.status_code,
                "title_word_matches": matched_words,
                "has_apply_signal": has_apply_signal,
                "source_type": source_type,
            },
        )

    return VerificationVerdict(
        status="UNVERIFIED",
        ownership_verified=True,
        listing_present=False,
        expired=False,
        apply_url_reachable=True,
        http_status=resp.status_code,
        final_url=final_url,
        redirect_chain=resp.redirect_chain,
        reason="HTTP 200 returned without recognizable job listing or apply content",
        evidence={"http_status": resp.status_code, "title_word_matches": matched_words},
    )
