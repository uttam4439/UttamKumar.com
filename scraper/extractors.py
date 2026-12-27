"""Modular official career & ATS job extractors (API, JSON-LD, RSS/XML, HTML, optional Playwright)."""

from __future__ import annotations

import json
import os
import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from typing import Any
from urllib.parse import urljoin, urlparse

from .config import DEFAULT_MAX_JOBS_PER_SOURCE, canonicalize_url, get_root_domain, is_safe_public_url
from .http_client import HttpClient
from .normalizer import NormalizedOpportunity, build_normalized_opportunity, strip_html
from .robots import RobotsPolicyChecker, detect_anti_bot_restriction


@dataclass
class ExtractionResult:
    opportunities: list[NormalizedOpportunity]
    status: str  # 'ok' | 'restricted' | 'unsupported' | 'error'
    http_status: int | None = None
    reason: str | None = None
    used_browser: bool = False


def _extract_jsonld_items(html_text: str) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for m in re.finditer(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>([\s\S]*?)</script>', html_text, re.I):
        raw = m.group(1).strip()
        if not raw:
            continue
        try:
            parsed = json.loads(raw)
        except Exception:
            continue
        stack = parsed if isinstance(parsed, list) else [parsed]
        while stack:
            node = stack.pop(0)
            if isinstance(node, dict):
                t = node.get("@type")
                if t == "JobPosting" or (isinstance(t, list) and "JobPosting" in t):
                    items.append(node)
                for val in node.values():
                    if isinstance(val, (dict, list)):
                        stack.append(val)
            elif isinstance(node, list):
                stack.extend(node)
    return items


def _parse_jsonld_location(loc_obj: Any) -> str | None:
    if isinstance(loc_obj, str):
        return loc_obj
    if isinstance(loc_obj, list):
        parts = [_parse_jsonld_location(x) for x in loc_obj]
        cleaned = [p for p in parts if p]
        return "; ".join(cleaned[:3]) if cleaned else None
    if isinstance(loc_obj, dict):
        addr = loc_obj.get("address") if isinstance(loc_obj.get("address"), dict) else loc_obj
        city = addr.get("addressLocality")
        region = addr.get("addressRegion")
        country = addr.get("addressCountry")
        if isinstance(country, dict):
            country = country.get("name")
        joined = ", ".join(str(x).strip() for x in (city, region, country) if x)
        return joined or None
    return None


def _prioritize_diverse_jobs(jobs: list[dict[str, Any]], title_key: str, max_jobs: int) -> list[dict[str, Any]]:
    """Avoid alphabetically biased slices by prioritizing internships, engineering, mobile, data & design alongside general roles."""
    if len(jobs) <= max_jobs:
        return jobs
    priority_pat = re.compile(
        r"\b(intern|internship|fresher|graduate|ios|swift|android|kotlin|react|frontend|front-end|java|python|data analyst|ui/ux|product design|software|developer|engineer|animation|mechanical)\b",
        re.I,
    )
    high = [j for j in jobs if priority_pat.search(str(j.get(title_key) or ""))]
    rest = [j for j in jobs if not priority_pat.search(str(j.get(title_key) or ""))]
    combined = high[:max_jobs]
    if len(combined) < max_jobs:
        combined.extend(rest[: max_jobs - len(combined)])
    return combined


def _extract_greenhouse(
    raw_json: str,
    company: dict[str, Any],
    source: dict[str, Any],
    max_jobs: int,
) -> list[NormalizedOpportunity]:
    data = json.loads(raw_json)
    jobs = _prioritize_diverse_jobs(data.get("jobs") or [], "title", max_jobs)
    results: list[NormalizedOpportunity] = []
    source_url = source["source_url"]
    for j in jobs:
        title = (j.get("title") or "").strip()
        abs_url = (j.get("absolute_url") or "").strip()
        safe, _ = is_safe_public_url(abs_url)
        if not title or not safe:
            continue
        loc_obj = j.get("location") or {}
        loc_name = loc_obj.get("name") if isinstance(loc_obj, dict) else str(loc_obj or "")
        depts = [d.get("name") for d in (j.get("departments") or []) if isinstance(d, dict) and d.get("name")]
        results.append(
            build_normalized_opportunity(
                company_id=str(company["id"]),
                company_name=company["name"],
                company_industry=company.get("industry"),
                career_source_id=source.get("id"),
                ats_job_id=str(j.get("id")) if j.get("id") is not None else None,
                external_requisition_id=str(j.get("requisition_id")) if j.get("requisition_id") else None,
                title=title,
                raw_description=j.get("content") or "",
                original_source_url=source_url,
                official_application_url=canonicalize_url(abs_url),
                source_type="greenhouse_api",
                location_raw=loc_name,
                department=", ".join(depts) if depts else None,
                posting_date=j.get("updated_at") or j.get("first_published"),
            )
        )
    return results


def _extract_lever(
    raw_json: str,
    company: dict[str, Any],
    source: dict[str, Any],
    max_jobs: int,
) -> list[NormalizedOpportunity]:
    data = json.loads(raw_json)
    if not isinstance(data, list):
        return []
    results: list[NormalizedOpportunity] = []
    source_url = source["source_url"]
    jobs = _prioritize_diverse_jobs(data, "text", max_jobs)
    for j in jobs:
        title = (j.get("text") or "").strip()
        hosted = (j.get("hostedUrl") or j.get("applyUrl") or "").strip()
        apply_url = (j.get("applyUrl") or hosted).strip()
        safe, _ = is_safe_public_url(hosted)
        if not title or not safe:
            continue
        cats = j.get("categories") or {}
        loc = cats.get("location") or ""
        dept = " / ".join(x for x in (cats.get("team"), cats.get("department")) if x) or None
        desc_parts = [j.get("descriptionPlain") or j.get("description") or ""]
        for lst in j.get("lists") or []:
            if isinstance(lst, dict):
                desc_parts.append(f"{lst.get('text', '')}: {lst.get('content', '')}")
        results.append(
            build_normalized_opportunity(
                company_id=str(company["id"]),
                company_name=company["name"],
                company_industry=company.get("industry"),
                career_source_id=source.get("id"),
                ats_job_id=str(j.get("id")) if j.get("id") else None,
                title=title,
                raw_description="\n".join(desc_parts),
                original_source_url=canonicalize_url(hosted),
                official_application_url=canonicalize_url(apply_url) if is_safe_public_url(apply_url)[0] else canonicalize_url(hosted),
                source_type="lever_api",
                location_raw=loc,
                department=dept,
                employment_type=cats.get("commitment"),
                explicit_work_mode=j.get("workplaceType"),
            )
        )
    return results


def _extract_ashby(
    raw_json: str,
    company: dict[str, Any],
    source: dict[str, Any],
    max_jobs: int,
) -> list[NormalizedOpportunity]:
    data = json.loads(raw_json)
    jobs = _prioritize_diverse_jobs(data.get("jobs") or [], "title", max_jobs)
    results: list[NormalizedOpportunity] = []
    for j in jobs:
        title = (j.get("title") or "").strip()
        job_url = (j.get("jobUrl") or j.get("applyUrl") or "").strip()
        apply_url = (j.get("applyUrl") or job_url).strip()
        safe, _ = is_safe_public_url(job_url)
        if not title or not safe:
            continue
        is_remote = j.get("isRemote")
        workplace = j.get("workplaceType") or ("Remote" if is_remote is True else None)
        comp_summary = None
        if isinstance(j.get("compensation"), dict):
            comp_summary = j["compensation"].get("compensationTierSummary")
        results.append(
            build_normalized_opportunity(
                company_id=str(company["id"]),
                company_name=company["name"],
                company_industry=company.get("industry"),
                career_source_id=source.get("id"),
                ats_job_id=str(j.get("id")) if j.get("id") else None,
                title=title,
                raw_description=j.get("descriptionHtml") or j.get("descriptionPlain") or "",
                original_source_url=canonicalize_url(job_url),
                official_application_url=canonicalize_url(apply_url) if is_safe_public_url(apply_url)[0] else canonicalize_url(job_url),
                source_type="ashby_api",
                location_raw=j.get("location") or "",
                department=j.get("department") or j.get("team"),
                employment_type=j.get("employmentType"),
                explicit_work_mode=workplace,
                posting_date=j.get("publishedAt"),
                structured_comp=comp_summary,
            )
        )
    return results


def _extract_smartrecruiters(
    raw_json: str,
    company: dict[str, Any],
    source: dict[str, Any],
    max_jobs: int,
) -> list[NormalizedOpportunity]:
    data = json.loads(raw_json)
    jobs = data.get("content") or []
    results: list[NormalizedOpportunity] = []
    slug = source.get("ats_board_slug") or ""
    for j in jobs[:max_jobs]:
        title = (j.get("name") or "").strip()
        jid = j.get("id")
        ref = (j.get("ref") or "").strip()
        public_url = f"https://jobs.smartrecruiters.com/{slug}/{jid}" if slug and jid else ref
        safe, _ = is_safe_public_url(public_url)
        if not title or not safe:
            continue
        loc = j.get("location") or {}
        loc_parts = [loc.get("city"), loc.get("region"), loc.get("country")]
        loc_raw = ", ".join(str(x) for x in loc_parts if x)
        dept = j.get("department", {}).get("label") if isinstance(j.get("department"), dict) else None
        results.append(
            build_normalized_opportunity(
                company_id=str(company["id"]),
                company_name=company["name"],
                company_industry=company.get("industry"),
                career_source_id=source.get("id"),
                ats_job_id=str(jid) if jid else None,
                title=title,
                raw_description=title,
                original_source_url=source["source_url"],
                official_application_url=canonicalize_url(public_url),
                source_type="smartrecruiters_api",
                location_raw=loc_raw,
                department=dept,
                employment_type=j.get("typeOfEmployment", {}).get("label") if isinstance(j.get("typeOfEmployment"), dict) else None,
                explicit_work_mode="Remote" if loc.get("remote") else None,
                posting_date=j.get("releasedDate"),
            )
        )
    return results


def _extract_rss_xml(
    raw_xml: str,
    company: dict[str, Any],
    source: dict[str, Any],
    max_jobs: int,
) -> list[NormalizedOpportunity]:
    results: list[NormalizedOpportunity] = []
    root = ET.fromstring(raw_xml)
    items = root.findall(".//item") or root.findall(".//{http://www.w3.org/2005/Atom}entry")
    for item in items[:max_jobs]:
        title_el = item.find("title") or item.find("{http://www.w3.org/2005/Atom}title")
        link_el = item.find("link") or item.find("{http://www.w3.org/2005/Atom}link")
        desc_el = item.find("description") or item.find("{http://www.w3.org/2005/Atom}summary")
        pub_el = item.find("pubDate") or item.find("{http://www.w3.org/2005/Atom}updated")
        title = (title_el.text or "").strip() if title_el is not None else ""
        href = ""
        if link_el is not None:
            href = (link_el.get("href") or link_el.text or "").strip()
        safe, _ = is_safe_public_url(href)
        if not title or not safe:
            continue
        results.append(
            build_normalized_opportunity(
                company_id=str(company["id"]),
                company_name=company["name"],
                company_industry=company.get("industry"),
                career_source_id=source.get("id"),
                title=title,
                raw_description=(desc_el.text or "") if desc_el is not None else "",
                original_source_url=source["source_url"],
                official_application_url=canonicalize_url(href),
                source_type="public_job_feed",
                posting_date=(pub_el.text or "").strip() if pub_el is not None and pub_el.text else None,
            )
        )
    return results


JOB_LINK_TITLE_HINT = re.compile(
    r"\b(?:engineer|developer|intern|internship|designer|analyst|manager|architect|scientist|specialist|lead|qa|devops|sdet|associate|graduate|fresher|trainee|coordinator)\b",
    re.I,
)
JOB_HREF_HINT = re.compile(r"/(?:job|jobs|opening|openings|position|positions|role|roles|requisition|career)[s/?_-]", re.I)


def _extract_html_or_jsonld(
    html_text: str,
    page_url: str,
    company: dict[str, Any],
    source: dict[str, Any],
    max_jobs: int,
) -> list[NormalizedOpportunity]:
    results: list[NormalizedOpportunity] = []
    # 1. Prefer structured Schema.org JobPosting JSON-LD if present
    jsonld_items = _extract_jsonld_items(html_text)
    for item in jsonld_items[:max_jobs]:
        title = (item.get("title") or "").strip()
        apply_url = (item.get("url") or page_url).strip()
        safe, _ = is_safe_public_url(apply_url)
        if not title or not safe:
            continue
        loc_raw = _parse_jsonld_location(item.get("jobLocation"))
        work_mode = "Remote" if str(item.get("jobLocationType", "")).upper() == "TELECOMMUTE" else None
        emp_type = item.get("employmentType")
        if isinstance(emp_type, list):
            emp_type = ", ".join(str(x) for x in emp_type)
        identifier = item.get("identifier")
        job_id = identifier.get("value") if isinstance(identifier, dict) else (str(identifier) if identifier else None)
        results.append(
            build_normalized_opportunity(
                company_id=str(company["id"]),
                company_name=company["name"],
                company_industry=company.get("industry"),
                career_source_id=source.get("id"),
                ats_job_id=job_id,
                title=title,
                raw_description=str(item.get("description") or ""),
                original_source_url=page_url,
                official_application_url=canonicalize_url(apply_url),
                source_type="jsonld_career_page",
                location_raw=loc_raw,
                employment_type=str(emp_type) if emp_type else None,
                explicit_work_mode=work_mode,
                posting_date=item.get("datePosted"),
                application_deadline=item.get("validThrough"),
            )
        )
    if results:
        return results

    # 2. Fallback: parse same-domain corporate HTML job links carrying job URL patterns + role titles
    base_root = get_root_domain(page_url)
    seen_links: set[str] = set()
    for m in re.finditer(r'<a[^>]+href=["\']([^"\']+)["\'][^>]*>([\s\S]{1,220}?)</a>', html_text, re.I):
        href = urljoin(page_url, m.group(1).strip())
        anchor_text = strip_html(m.group(2))
        if not anchor_text or len(anchor_text) < 4 or len(anchor_text) > 110:
            continue
        safe, _ = is_safe_public_url(href)
        if not safe:
            continue
        href_root = get_root_domain(href)
        if href_root != base_root:
            continue
        canon_href = canonicalize_url(href)
        if canon_href == canonicalize_url(page_url) or canon_href in seen_links:
            continue
        if JOB_HREF_HINT.search(canon_href) and JOB_LINK_TITLE_HINT.search(anchor_text):
            seen_links.add(canon_href)
            results.append(
                build_normalized_opportunity(
                    company_id=str(company["id"]),
                    company_name=company["name"],
                    company_industry=company.get("industry"),
                    career_source_id=source.get("id"),
                    title=anchor_text,
                    raw_description="",
                    original_source_url=page_url,
                    official_application_url=canon_href,
                    source_type="official_career_page",
                )
            )
            if len(results) >= max_jobs:
                break
    return results


def _try_playwright_html(url: str) -> str | None:
    """Optional Playwright fallback when JS rendering is enabled and Playwright is installed."""
    if os.environ.get("OF_ENABLE_PLAYWRIGHT", "").lower() not in ("1", "true"):
        return None
    try:
        from playwright.sync_api import sync_playwright  # type: ignore
    except ImportError:
        return None

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        try:
            page = browser.new_page()
            page.goto(url, wait_until="networkidle", timeout=20000)
            return page.content()
        finally:
            browser.close()


def extract_from_source(
    company: dict[str, Any],
    source: dict[str, Any],
    http_client: HttpClient,
    robots_checker: RobotsPolicyChecker,
    max_jobs: int = DEFAULT_MAX_JOBS_PER_SOURCE,
) -> ExtractionResult:
    """Fetch a registered CareerSource safely and extract normalized opportunities."""
    source_url = source["source_url"]
    source_type = source["source_type"]

    robots_res = robots_checker.check(source_url)
    if not robots_res.allowed:
        return ExtractionResult(
            opportunities=[],
            status="restricted",
            http_status=robots_res.http_status,
            reason=robots_res.reason,
        )

    accept = (
        "application/json"
        if source_type in ("greenhouse_api", "lever_api", "ashby_api", "smartrecruiters_api", "workable_api")
        else "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
    )
    resp = http_client.get(
        source_url,
        allow_redirects=True,
        min_delay=robots_res.crawl_delay,
        accept=accept,
    )
    if resp.error:
        return ExtractionResult(opportunities=[], status="error", http_status=resp.status_code, reason=resp.error)

    restriction = detect_anti_bot_restriction(resp.status_code, resp.text)
    if restriction:
        return ExtractionResult(opportunities=[], status="restricted", http_status=resp.status_code, reason=restriction)

    if resp.status_code and resp.status_code >= 400:
        return ExtractionResult(
            opportunities=[],
            status="error",
            http_status=resp.status_code,
            reason=f"Source returned HTTP {resp.status_code}",
        )

    try:
        if source_type == "greenhouse_api":
            opps = _extract_greenhouse(resp.text, company, source, max_jobs)
        elif source_type == "lever_api":
            opps = _extract_lever(resp.text, company, source, max_jobs)
        elif source_type == "ashby_api":
            opps = _extract_ashby(resp.text, company, source, max_jobs)
        elif source_type == "smartrecruiters_api":
            opps = _extract_smartrecruiters(resp.text, company, source, max_jobs)
        elif source_type == "public_job_feed":
            opps = _extract_rss_xml(resp.text, company, source, max_jobs)
        else:
            opps = _extract_html_or_jsonld(resp.text, resp.final_url or source_url, company, source, max_jobs)
            used_browser = False
            if not opps and source_type == "official_career_page":
                pw_html = _try_playwright_html(source_url)
                if pw_html:
                    used_browser = True
                    opps = _extract_html_or_jsonld(pw_html, source_url, company, source, max_jobs)
            return ExtractionResult(
                opportunities=opps,
                status="ok" if opps or "js-disabled" not in resp.text.lower() else "unsupported",
                http_status=resp.status_code,
                used_browser=used_browser,
            )

        return ExtractionResult(opportunities=opps, status="ok", http_status=resp.status_code)
    except Exception as exc:
        return ExtractionResult(
            opportunities=[],
            status="error",
            http_status=resp.status_code,
            reason=f"Extraction parse failed: {type(exc).__name__}",
        )
