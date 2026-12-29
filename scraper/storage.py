"""Supabase PostgREST & local JSON storage adapters for discovery scraper runs."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
import os
from typing import Any
import requests

from .config import canonicalize_url, USER_AGENT
from .dedup import compute_opportunity_diff, find_existing_match, fingerprint_opportunity
from .discovery import DiscoveredSource
from .normalizer import NormalizedOpportunity, normalize_title_key
from .verifier import VerificationVerdict


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class SupabaseStorage:
    """Service-role REST client persisting career sources, verified opportunities, skills, and audit logs."""

    def __init__(self, supabase_url: str, service_role_key: str) -> None:
        self.base_url = supabase_url.rstrip("/")
        self.key = service_role_key
        self.session = requests.Session()
        self.session.headers.update(
            {
                "apikey": self.key,
                "Authorization": f"Bearer {self.key}",
                "Content-Type": "application/json",
                "User-Agent": USER_AGENT,
            }
        )

    def _request(self, method: str, path: str, *, params: dict[str, Any] | None = None, json_body: Any = None, prefer: str | None = None) -> Any:
        headers = {}
        if prefer:
            headers["Prefer"] = prefer
        resp = self.session.request(
            method,
            f"{self.base_url}/rest/v1/{path}",
            params=params,
            json=json_body,
            headers=headers,
            timeout=20,
        )
        if not resp.ok:
            raise RuntimeError(f"Supabase REST {method} {path} failed ({resp.status_code}): {resp.text[:400]}")
        if resp.text.strip():
            return resp.json()
        return None

    def fetch_companies(self, limit: int = 50, featured_first: bool = True) -> list[dict[str, Any]]:
        order = "featured.desc,id.asc" if featured_first else "id.asc"
        return self._request(
            "GET",
            "companies",
            params={
                "select": "id,name,slug,industry,careers_url,categories,featured",
                "order": order,
                "limit": str(limit),
            },
        ) or []

    def upsert_career_source(self, src: DiscoveredSource) -> dict[str, Any]:
        next_recheck = (
            datetime.now(timezone.utc) + timedelta(hours=12 if src.support_status == "supported" else 72)
        ).isoformat()
        payload = {
            "company_id": src.company_id,
            "source_url": src.source_url,
            "canonical_domain": src.canonical_domain,
            "source_type": src.source_type,
            "ats_provider": src.ats_provider,
            "ats_board_slug": src.ats_board_slug,
            "robots_allowed": src.robots_allowed,
            "robots_checked_at": _now_iso(),
            "support_status": src.support_status,
            "http_status": src.http_status,
            "failure_reason": src.failure_reason,
            "is_active": True,
            "priority_score": src.priority_score,
            "discovered_from_url": src.discovered_from_url,
            "last_discovered_at": _now_iso(),
            "next_recheck_at": next_recheck,
            "metadata": src.metadata,
        }
        rows = self._request(
            "POST",
            "career_sources",
            params={"on_conflict": "source_url"},
            json_body=payload,
            prefer="resolution=merge-duplicates,return=representation",
        )
        return rows[0] if rows else payload

    def fetch_due_career_sources(self, limit: int = 40, include_pending: bool = True) -> list[dict[str, Any]]:
        statuses = "(supported,pending,needs_review)" if include_pending else "(supported)"
        rows = self._request(
            "GET",
            "career_sources",
            params={
                "select": "id,company_id,source_url,canonical_domain,source_type,ats_provider,ats_board_slug,support_status,priority_score,discovered_from_url,next_recheck_at",
                "is_active": "eq.true",
                "support_status": f"in.{statuses}",
                "order": "priority_score.desc,last_scraped_at.asc.nullsfirst",
                "limit": str(limit),
            },
        ) or []
        if not rows:
            return []
        company_ids = list({r["company_id"] for r in rows})
        comp_rows = self._request(
            "GET",
            "companies",
            params={
                "select": "id,name,industry,careers_url,slug",
                "id": f"in.({','.join(company_ids)})",
            },
        ) or []
        comp_map = {c["id"]: c for c in comp_rows}
        for r in rows:
            r["company"] = comp_map.get(r["company_id"])
        return [r for r in rows if r.get("company")]

    def mark_source_scraped(self, source_id: str, support_status: str, http_status: int | None, reason: str | None = None) -> None:
        next_recheck = (
            datetime.now(timezone.utc) + timedelta(hours=12 if support_status == "supported" else 72)
        ).isoformat()
        self._request(
            "PATCH",
            "career_sources",
            params={"id": f"eq.{source_id}"},
            json_body={
                "support_status": support_status,
                "http_status": http_status,
                "failure_reason": reason,
                "last_scraped_at": _now_iso(),
                "next_recheck_at": next_recheck,
            },
        )

    def fetch_existing_opportunities_for_company(self, company_id: str) -> list[dict[str, Any]]:
        return self._request(
            "GET",
            "opportunities",
            params={
                "select": "id,company_id,source_type,ats_job_id,dedup_fingerprint,title,normalized_title,country,city,work_mode,opportunity_type,experience_level,required_skills,compensation_raw,application_deadline,official_application_url,verification_status",
                "company_id": f"eq.{company_id}",
                "limit": "500",
            },
        ) or []

    def create_scraper_run(self, run_mode: str, trigger_source: str) -> str:
        rows = self._request(
            "POST",
            "scraper_runs",
            json_body={"run_mode": run_mode, "trigger_source": trigger_source, "status": "running"},
            prefer="return=representation",
        )
        return rows[0]["id"]

    def finish_scraper_run(self, run_id: str, stats: dict[str, Any]) -> None:
        self._request(
            "PATCH",
            "scraper_runs",
            params={"id": f"eq.{run_id}"},
            json_body={**stats, "finished_at": _now_iso()},
        )

    def save_opportunity_with_verification(
        self,
        *,
        opp: NormalizedOpportunity,
        verdict: VerificationVerdict,
        existing_by_fp: dict[str, dict[str, Any]],
        existing_by_ats: dict[tuple[str, str, str], dict[str, Any]],
        existing_by_title_loc: dict[tuple[str, str, str], dict[str, Any]],
        scraper_run_id: str | None = None,
    ) -> str:
        """Insert or deduplicate-update an opportunity, its skills, verification log, and change history. Returns 'inserted'|'updated'|'unchanged'."""
        now_iso = _now_iso()
        fp = fingerprint_opportunity(opp)
        existing = find_existing_match(opp, existing_by_fp, existing_by_ats, existing_by_title_loc)

        payload: dict[str, Any] = {
            "company_id": opp.company_id,
            "career_source_id": opp.career_source_id,
            "company_name": opp.company_name,
            "ats_job_id": opp.ats_job_id,
            "external_requisition_id": opp.external_requisition_id,
            "dedup_fingerprint": existing["dedup_fingerprint"] if existing else fp,
            "title": opp.title,
            "description": opp.description,
            "job_category": opp.job_category,
            "domain": opp.domain,
            "specialization": opp.specialization,
            "required_skills": opp.required_skills,
            "preferred_skills": opp.preferred_skills,
            "experience_level": opp.experience_level,
            "min_experience_years": opp.min_experience_years,
            "max_experience_years": opp.max_experience_years,
            "experience_raw": opp.experience_raw,
            "opportunity_type": opp.opportunity_type,
            "employment_type": opp.employment_type,
            "location_raw": opp.location_raw,
            "country": opp.country,
            "state": opp.state,
            "city": opp.city,
            "work_mode": opp.work_mode,
            "salary_min": opp.salary_min,
            "salary_max": opp.salary_max,
            "stipend_amount": opp.stipend_amount,
            "currency": opp.currency,
            "compensation_raw": opp.compensation_raw,
            "application_deadline": opp.application_deadline,
            "posting_date": opp.posting_date,
            "original_source_url": canonicalize_url(opp.original_source_url),
            "official_application_url": canonicalize_url(opp.official_application_url),
            "source_type": opp.source_type,
            "verification_status": verdict.status,
            "verification_summary": verdict.reason,
            "verification_evidence": verdict.evidence,
            "is_active": verdict.status != "CLOSED",
            "last_discovered_at": now_iso,
            "last_verified_at": now_iso,
            "next_recheck_at": (datetime.now(timezone.utc) + timedelta(hours=24)).isoformat(),
        }

        action = "unchanged"
        opp_id: str
        if existing:
            opp_id = existing["id"]
            diff = compute_opportunity_diff(existing, payload)
            self._request("PATCH", "opportunities", params={"id": f"eq.{opp_id}"}, json_body=payload)
            if diff:
                action = "updated"
                prev_status = existing.get("verification_status")
                change_type = "closed" if verdict.status == "CLOSED" and prev_status != "CLOSED" else "updated"
                self._request(
                    "POST",
                    "opportunity_change_history",
                    json_body={
                        "opportunity_id": opp_id,
                        "scraper_run_id": scraper_run_id,
                        "change_type": change_type,
                        "changed_fields": diff,
                        "previous_status": prev_status,
                        "new_status": verdict.status,
                    },
                )
        else:
            rows = self._request(
                "POST",
                "opportunities",
                params={"on_conflict": "dedup_fingerprint"},
                json_body=payload,
                prefer="resolution=merge-duplicates,return=representation",
            )
            created_row = rows[0]
            opp_id = created_row["id"]
            action = "inserted"
            existing_by_fp[payload["dedup_fingerprint"]] = {**payload, "id": opp_id}
            if opp.ats_job_id:
                existing_by_ats[(opp.company_id, opp.source_type, opp.ats_job_id)] = {**payload, "id": opp_id}
            loc_key = normalize_title_key(opp.city or opp.country or opp.location_raw or "")
            existing_by_title_loc[(opp.company_id, normalize_title_key(opp.title), loc_key)] = {**payload, "id": opp_id}
            self._request(
                "POST",
                "opportunity_change_history",
                json_body={
                    "opportunity_id": opp_id,
                    "scraper_run_id": scraper_run_id,
                    "change_type": "created",
                    "changed_fields": {"source_type": opp.source_type, "title": opp.title},
                    "previous_status": None,
                    "new_status": verdict.status,
                },
            )

        # Upsert normalized OpportunitySkills rows
        skill_rows = []
        seen_sk: set[str] = set()
        for req in opp.required_skills:
            norm = normalize_title_key(req)
            if norm and norm not in seen_sk:
                seen_sk.add(norm)
                skill_rows.append(
                    {
                        "opportunity_id": opp_id,
                        "skill_name": req,
                        "normalized_skill": norm,
                        "requirement_type": "required",
                    }
                )
        for pref in opp.preferred_skills:
            norm = normalize_title_key(pref)
            if norm and norm not in seen_sk:
                seen_sk.add(norm)
                skill_rows.append(
                    {
                        "opportunity_id": opp_id,
                        "skill_name": pref,
                        "normalized_skill": norm,
                        "requirement_type": "preferred",
                    }
                )
        if skill_rows:
            self._request(
                "POST",
                "opportunity_skills",
                params={"on_conflict": "opportunity_id,normalized_skill"},
                json_body=skill_rows,
                prefer="resolution=merge-duplicates",
            )

        # Append verification audit log only on creation, status change, or non-VERIFIED outcomes
        prev_status = existing.get("verification_status") if existing else None
        if not existing or prev_status != verdict.status or verdict.status != "VERIFIED":
            self._request(
                "POST",
                "verification_logs",
                json_body={
                    "opportunity_id": opp_id,
                    "career_source_id": opp.career_source_id,
                    "scraper_run_id": scraper_run_id,
                    "check_type": "full_recheck",
                    "checked_url": payload["official_application_url"],
                    "final_url": verdict.final_url,
                    "http_status": verdict.http_status,
                    "redirect_chain": verdict.redirect_chain,
                    "ownership_verified": verdict.ownership_verified,
                    "listing_present": verdict.listing_present,
                    "expired": verdict.expired,
                    "previous_status": prev_status,
                    "new_status": verdict.status,
                    "reason": verdict.reason,
                    "evidence": verdict.evidence,
                },
            )
        return action

    def fetch_opportunities_due_for_recheck(self, limit: int = 50) -> list[dict[str, Any]]:
        rows = self._request(
            "GET",
            "opportunities",
            params={
                "select": "id,company_id,career_source_id,title,original_source_url,official_application_url,application_deadline,source_type,verification_status,next_recheck_at",
                "is_active": "eq.true",
                "order": "next_recheck_at.asc",
                "limit": str(limit),
            },
        ) or []
        if not rows:
            return []
        cids = list({r["company_id"] for r in rows})
        comps = self._request(
            "GET",
            "companies",
            params={"select": "id,careers_url", "id": f"in.({','.join(cids)})"},
        ) or []
        cmap = {c["id"]: c["careers_url"] for c in comps}
        for r in rows:
            r["company_careers_url"] = cmap.get(r["company_id"], "")
        return rows

    def update_verification_result(self, row: dict[str, Any], verdict: VerificationVerdict, scraper_run_id: str | None = None) -> None:
        now_iso = _now_iso()
        next_recheck = (
            datetime.now(timezone.utc) + timedelta(hours=24 if verdict.status == "VERIFIED" else 12)
        ).isoformat()
        self._request(
            "PATCH",
            "opportunities",
            params={"id": f"eq.{row['id']}"},
            json_body={
                "verification_status": verdict.status,
                "verification_summary": verdict.reason,
                "verification_evidence": verdict.evidence,
                "is_active": verdict.status != "CLOSED",
                "last_verified_at": now_iso,
                "next_recheck_at": next_recheck,
            },
        )
        if row.get("verification_status") != verdict.status:
            change_type = "closed" if verdict.status == "CLOSED" else ("verified" if verdict.status == "VERIFIED" else "needs_recheck")
            self._request(
                "POST",
                "opportunity_change_history",
                json_body={
                    "opportunity_id": row["id"],
                    "scraper_run_id": scraper_run_id,
                    "change_type": change_type,
                    "changed_fields": {"verification_status": {"before": row.get("verification_status"), "after": verdict.status}},
                    "previous_status": row.get("verification_status"),
                    "new_status": verdict.status,
                },
            )
        if row.get("verification_status") != verdict.status or verdict.status != "VERIFIED":
            self._request(
                "POST",
                "verification_logs",
                json_body={
                    "opportunity_id": row["id"],
                    "career_source_id": row.get("career_source_id"),
                    "scraper_run_id": scraper_run_id,
                    "check_type": "full_recheck",
                    "checked_url": row["official_application_url"],
                    "final_url": verdict.final_url,
                    "http_status": verdict.http_status,
                    "redirect_chain": verdict.redirect_chain,
                    "ownership_verified": verdict.ownership_verified,
                    "listing_present": verdict.listing_present,
                    "expired": verdict.expired,
                    "previous_status": row.get("verification_status"),
                    "new_status": verdict.status,
                    "reason": verdict.reason,
                    "evidence": verdict.evidence,
                },
            )


def load_companies_from_json(json_path: str, limit: int = 50) -> list[dict[str, Any]]:
    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    # Prioritize featured companies first when using local JSON
    sorted_rows = sorted(data, key=lambda c: (not bool(c.get("featured")), c.get("id", "")))
    return [
        {
            "id": r["id"],
            "name": r["name"],
            "slug": r.get("slug"),
            "industry": r.get("industry"),
            "careers_url": r.get("careersUrl") or r.get("careers_url"),
            "featured": bool(r.get("featured")),
        }
        for r in sorted_rows[:limit]
    ]
