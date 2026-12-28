"""CLI entrypoint for background discovery, extraction, deduplication, and independent verification."""

from __future__ import annotations

import argparse
from dataclasses import asdict
import json
import os
import sys
from typing import Any

from .config import DEFAULT_MAX_JOBS_PER_SOURCE
from .dedup import fingerprint_opportunity
from .discovery import discover_career_sources_for_company
from .extractors import extract_from_source
from .http_client import HttpClient
from .normalizer import normalize_title_key
from .robots import RobotsPolicyChecker
from .storage import SupabaseStorage, load_companies_from_json
from .verifier import verify_opportunity_listing


def _require_supabase_storage() -> SupabaseStorage:
    url = os.environ.get("SUPABASE_URL") or os.environ.get("VITE_SUPABASE_URL") or ""
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or ""
    if not url or not key:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for database persistence."
        )
    return SupabaseStorage(url, key)


def run_discover(
    *,
    companies: list[dict[str, Any]],
    http_client: HttpClient,
    robots_checker: RobotsPolicyChecker,
    storage: SupabaseStorage | None = None,
    output_json: str | None = None,
) -> dict[str, Any]:
    results = []
    supported = 0
    restricted = 0
    needs_review = 0

    for comp in companies:
        sources = discover_career_sources_for_company(comp, http_client, robots_checker)
        for src in sources:
            if src.support_status == "supported":
                supported += 1
            elif src.support_status == "restricted":
                restricted += 1
            else:
                needs_review += 1
            saved = storage.upsert_career_source(src) if storage else {
                **asdict(src),
                "company_name": comp.get("name"),
                "industry": comp.get("industry"),
            }
            results.append(saved)

    summary = {
        "companies_inspected": len(companies),
        "sources_discovered": len(results),
        "supported": supported,
        "restricted": restricted,
        "needs_review": needs_review,
        "sources": results if not storage else results[:20],
    }
    if output_json:
        with open(output_json, "w", encoding="utf-8") as f:
            json.dump(summary, f, indent=2, default=str)
    return summary


def run_scrape_and_verify(
    *,
    storage: SupabaseStorage | None,
    sources_with_companies: list[dict[str, Any]],
    http_client: HttpClient,
    robots_checker: RobotsPolicyChecker,
    max_jobs_per_source: int = DEFAULT_MAX_JOBS_PER_SOURCE,
    trigger_source: str = "manual",
    output_json: str | None = None,
) -> dict[str, Any]:
    run_id = storage.create_scraper_run("scrape", trigger_source) if storage else None
    stats = {
        "status": "completed",
        "sources_checked": 0,
        "sources_supported": 0,
        "sources_restricted": 0,
        "sources_failed": 0,
        "opportunities_discovered": 0,
        "opportunities_inserted": 0,
        "opportunities_updated": 0,
        "opportunities_closed": 0,
        "verification_checks_run": 0,
        "error_summary": [],
    }
    dry_records: list[dict[str, Any]] = []
    company_cache_existing: dict[str, tuple[dict[str, Any], dict[tuple[str, str, str], Any], dict[tuple[str, str, str], Any]]] = {}

    for src in sources_with_companies:
        comp = src["company"]
        stats["sources_checked"] += 1
        extraction = extract_from_source(
            comp, src, http_client, robots_checker, max_jobs=max_jobs_per_source
        )
        if extraction.status == "restricted":
            stats["sources_restricted"] += 1
            if storage and src.get("id"):
                storage.mark_source_scraped(src["id"], "restricted", extraction.http_status, extraction.reason)
            continue
        if extraction.status == "error":
            stats["sources_failed"] += 1
            stats["error_summary"].append({"source_url": src["source_url"], "reason": extraction.reason})
            if storage and src.get("id"):
                storage.mark_source_scraped(src["id"], "needs_review", extraction.http_status, extraction.reason)
            continue

        stats["sources_supported"] += 1
        if storage and src.get("id"):
            storage.mark_source_scraped(src["id"], "supported", extraction.http_status, None)

        if storage and comp["id"] not in company_cache_existing:
            existing_rows = storage.fetch_existing_opportunities_for_company(comp["id"])
            by_fp = {r["dedup_fingerprint"]: r for r in existing_rows}
            by_ats = {
                (r["company_id"], r["source_type"], r["ats_job_id"]): r
                for r in existing_rows
                if r.get("ats_job_id")
            }
            by_title_loc = {
                (
                    r["company_id"],
                    r["normalized_title"],
                    normalize_title_key(r.get("city") or r.get("country") or ""),
                ): r
                for r in existing_rows
            }
            company_cache_existing[comp["id"]] = (by_fp, by_ats, by_title_loc)

        for opp in extraction.opportunities:
            stats["opportunities_discovered"] += 1
            stats["verification_checks_run"] += 1
            verdict = verify_opportunity_listing(
                company_careers_url=comp.get("careers_url") or src["source_url"],
                original_source_url=opp.original_source_url,
                official_application_url=opp.official_application_url,
                title=opp.title,
                company_name=comp.get("name"),
                application_deadline=opp.application_deadline,
                source_type=opp.source_type,
                discovered_from_official_site=True,
                http_client=http_client,
                live_check_url=True,
            )
            if verdict.status == "CLOSED":
                stats["opportunities_closed"] += 1

            if storage:
                by_fp, by_ats, by_title_loc = company_cache_existing[comp["id"]]
                action = storage.save_opportunity_with_verification(
                    opp=opp,
                    verdict=verdict,
                    existing_by_fp=by_fp,
                    existing_by_ats=by_ats,
                    existing_by_title_loc=by_title_loc,
                    scraper_run_id=run_id,
                )
                if action == "inserted":
                    stats["opportunities_inserted"] += 1
                elif action == "updated":
                    stats["opportunities_updated"] += 1
            else:
                dry_records.append(
                    {
                        "dedup_fingerprint": fingerprint_opportunity(opp),
                        "opportunity": asdict(opp),
                        "verification": asdict(verdict),
                    }
                )

    if stats["sources_failed"] > 0 and stats["sources_supported"] == 0:
        stats["status"] = "failed"
    elif stats["sources_failed"] > 0:
        stats["status"] = "partial"

    if storage and run_id:
        storage.finish_scraper_run(run_id, stats)

    result = {**stats, "records": dry_records} if not storage else stats
    if output_json:
        with open(output_json, "w", encoding="utf-8") as f:
            json.dump(result, f, indent=2, default=str)
    return result


def run_verify(
    *,
    storage: SupabaseStorage,
    http_client: HttpClient,
    limit: int = 80,
    trigger_source: str = "manual",
) -> dict[str, Any]:
    run_id = storage.create_scraper_run("verify", trigger_source)
    due = storage.fetch_opportunities_due_for_recheck(limit=limit)
    checked = 0
    closed = 0
    verified = 0
    needs_recheck = 0
    for row in due:
        checked += 1
        verdict = verify_opportunity_listing(
            company_careers_url=row.get("company_careers_url") or row["original_source_url"],
            original_source_url=row["original_source_url"],
            official_application_url=row["official_application_url"],
            title=row["title"],
            application_deadline=row.get("application_deadline"),
            source_type=row.get("source_type") or "",
            discovered_from_official_site=True,
            http_client=http_client,
            live_check_url=True,
        )
        if verdict.status == "VERIFIED":
            verified += 1
        elif verdict.status == "CLOSED":
            closed += 1
        elif verdict.status == "NEEDS_RECHECK":
            needs_recheck += 1
        storage.update_verification_result(row, verdict, scraper_run_id=run_id)

    stats = {
        "status": "completed",
        "verification_checks_run": checked,
        "opportunities_closed": closed,
        "error_summary": [],
    }
    storage.finish_scraper_run(run_id, stats)
    return {**stats, "verified": verified, "needs_recheck": needs_recheck}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Opportunity Finder career discovery CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    p_disc = sub.add_parser("discover", help="Discover official ATS feeds & career sources")
    p_disc.add_argument("--limit", type=int, default=40)
    p_disc.add_argument("--companies-json", type=str, default="src/data/companies.json")
    p_disc.add_argument("--dry-run", action="store_true")
    p_disc.add_argument("--output-json", type=str, default=None)

    p_scrape = sub.add_parser("scrape", help="Extract, deduplicate, and verify jobs from sources")
    p_scrape.add_argument("--limit", type=int, default=25)
    p_scrape.add_argument("--max-jobs-per-source", type=int, default=DEFAULT_MAX_JOBS_PER_SOURCE)
    p_scrape.add_argument("--trigger", type=str, default="manual")
    p_scrape.add_argument("--dry-run-json", type=str, default=None, help="Read discovered sources JSON without DB")
    p_scrape.add_argument("--output-json", type=str, default=None)

    p_ver = sub.add_parser("verify", help="Re-verify due opportunities and close expired listings")
    p_ver.add_argument("--limit", type=int, default=80)
    p_ver.add_argument("--trigger", type=str, default="manual")

    args = parser.parse_args(argv)
    http_client = HttpClient()
    robots_checker = RobotsPolicyChecker(http_client)

    if args.command == "discover":
        storage = None if args.dry_run else _require_supabase_storage()
        companies = (
            storage.fetch_companies(limit=args.limit)
            if storage
            else load_companies_from_json(args.companies_json, limit=args.limit)
        )
        res = run_discover(
            companies=companies,
            http_client=http_client,
            robots_checker=robots_checker,
            storage=storage,
            output_json=args.output_json,
        )
        print(json.dumps(res, indent=2, default=str))
        return 0

    if args.command == "scrape":
        if args.dry_run_json:
            with open(args.dry_run_json, "r", encoding="utf-8") as f:
                data = json.load(f)
            sources = []
            for s in data.get("sources", [])[: args.limit]:
                if s.get("support_status") == "supported" and s.get("source_type") in (
                    "greenhouse_api",
                    "lever_api",
                    "ashby_api",
                    "smartrecruiters_api",
                    "jsonld_career_page",
                    "public_job_feed",
                    "official_career_page",
                ):
                    sources.append(
                        {
                            **s,
                            "company": {
                                "id": s["company_id"],
                                "name": s.get("company_name") or s["company_id"],
                                "careers_url": s.get("discovered_from_url") or s["source_url"],
                                "industry": s.get("industry"),
                            },
                        }
                    )
            res = run_scrape_and_verify(
                storage=None,
                sources_with_companies=sources,
                http_client=http_client,
                robots_checker=robots_checker,
                max_jobs_per_source=args.max_jobs_per_source,
                trigger_source=args.trigger,
                output_json=args.output_json,
            )
            print(json.dumps({k: v for k, v in res.items() if k != "records"}, indent=2))
            return 0

        storage = _require_supabase_storage()
        sources = storage.fetch_due_career_sources(limit=args.limit)
        res = run_scrape_and_verify(
            storage=storage,
            sources_with_companies=sources,
            http_client=http_client,
            robots_checker=robots_checker,
            max_jobs_per_source=args.max_jobs_per_source,
            trigger_source=args.trigger,
            output_json=args.output_json,
        )
        print(json.dumps(res, indent=2))
        return 0

    if args.command == "verify":
        storage = _require_supabase_storage()
        res = run_verify(
            storage=storage,
            http_client=http_client,
            limit=args.limit,
            trigger_source=args.trigger,
        )
        print(json.dumps(res, indent=2))
        return 0

    return 1


if __name__ == "__main__":
    sys.exit(main())

# Hello AI