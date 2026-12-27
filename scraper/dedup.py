"""Deterministic duplicate detection and change history tracking for opportunities."""

from __future__ import annotations

import hashlib
import re
from typing import Any
from urllib.parse import urlparse

from .config import canonicalize_url
from .normalizer import NormalizedOpportunity, normalize_title_key


def compute_dedup_fingerprint(
    *,
    company_id: str,
    title: str,
    location_raw: str | None = None,
    country: str | None = None,
    city: str | None = None,
    official_application_url: str = "",
    ats_job_id: str | None = None,
    source_type: str = "",
) -> str:
    """Compute stable SHA-256 deduplication key matching Postgres unique constraint."""
    cid = (company_id or "").strip().upper()
    if ats_job_id:
        key = f"ats|{cid}|{source_type}|{ats_job_id.strip()}"
    else:
        norm_title = normalize_title_key(title)
        norm_loc = normalize_title_key(city or country or location_raw or "unspecified")
        canon_url = canonicalize_url(official_application_url)
        key = f"url|{cid}|{norm_title}|{norm_loc}|{canon_url}"
    return hashlib.sha256(key.encode("utf-8")).hexdigest()


def fingerprint_opportunity(opp: NormalizedOpportunity) -> str:
    return compute_dedup_fingerprint(
        company_id=opp.company_id,
        title=opp.title,
        location_raw=opp.location_raw,
        country=opp.country,
        city=opp.city,
        official_application_url=opp.official_application_url,
        ats_job_id=opp.ats_job_id,
        source_type=opp.source_type,
    )


def find_existing_match(
    opp: NormalizedOpportunity,
    existing_by_fingerprint: dict[str, dict[str, Any]],
    existing_by_ats: dict[tuple[str, str, str], dict[str, Any]],
    existing_by_title_loc: dict[tuple[str, str, str], dict[str, Any]],
) -> dict[str, Any] | None:
    """Locate an existing DB row using fingerprint, ATS job ID, or (company, title, location/url)."""
    fp = fingerprint_opportunity(opp)
    if fp in existing_by_fingerprint:
        return existing_by_fingerprint[fp]

    if opp.ats_job_id:
        ats_hit = existing_by_ats.get((opp.company_id, opp.source_type, opp.ats_job_id))
        if ats_hit is not None:
            return ats_hit

    loc_key = normalize_title_key(opp.city or opp.country or opp.location_raw or "")
    title_key = normalize_title_key(opp.title)
    if title_key and (opp.company_id, title_key, loc_key) in existing_by_title_loc:
        return existing_by_title_loc[(opp.company_id, title_key, loc_key)]

    return None


DIFF_FIELDS = (
    "title",
    "country",
    "city",
    "work_mode",
    "opportunity_type",
    "experience_level",
    "compensation_raw",
    "application_deadline",
    "official_application_url",
    "verification_status",
)


def compute_opportunity_diff(
    existing: dict[str, Any],
    incoming_payload: dict[str, Any],
) -> dict[str, dict[str, Any]]:
    """Return structured {field: {before, after}} diff for audit/change history."""
    changes: dict[str, dict[str, Any]] = {}
    for field in DIFF_FIELDS:
        old_val = existing.get(field)
        new_val = incoming_payload.get(field)
        if old_val != new_val:
            changes[field] = {"before": old_val, "after": new_val}
    if sorted(existing.get("required_skills") or []) != sorted(incoming_payload.get("required_skills") or []):
        changes["required_skills"] = {
            "before": existing.get("required_skills") or [],
            "after": incoming_payload.get("required_skills") or [],
        }
    return changes
