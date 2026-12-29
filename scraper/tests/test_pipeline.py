"""Unit & integration tests for Opportunity Finder discovery, scraping, dedup & verification pipeline."""

from __future__ import annotations

import json
import unittest

from scraper.config import canonicalize_url, get_root_domain, is_safe_public_url
from scraper.dedup import compute_dedup_fingerprint, compute_opportunity_diff, find_existing_match
from scraper.discovery import detect_ats_from_url, discover_career_sources_for_company
from scraper.extractors import extract_from_source
from scraper.http_client import HttpClient, HttpResponseData
from scraper.normalizer import build_normalized_opportunity, normalize_title_key
from scraper.robots import RobotsPolicyChecker
from scraper.storage import SupabaseStorage
from scraper.verifier import VerificationVerdict, verify_opportunity_listing


class FakeHttpClient(HttpClient):
    """Deterministic fake HTTP client for isolated pipeline tests."""

    def __init__(self, responses: dict[str, HttpResponseData]) -> None:
        super().__init__(rate_limit_seconds=0.0, max_retries=0)
        self.responses = responses
        self.requested_urls: list[str] = []

    def get(self, url: str, *, allow_redirects: bool = True, use_cache: bool = False, min_delay: float | None = None, accept: str = "") -> HttpResponseData:
        self.requested_urls.append(url)
        safe, reason = is_safe_public_url(url)
        if not safe:
            return HttpResponseData(url=url, final_url=url, status_code=None, error=reason)
        if url in self.responses:
            return self.responses[url]
        return HttpResponseData(url=url, final_url=url, status_code=404, text="Not Found")


class PipelineTests(unittest.TestCase):
    def test_url_safety_and_domain_helpers(self) -> None:
        from scraper.normalizer import strip_html
        self.assertEqual(strip_html("&lt;div&gt;&lt;p&gt;Hello &amp; Welcome&lt;/p&gt;&lt;/div&gt;"), "Hello & Welcome")
        self.assertEqual(get_root_domain("careers.infosys.co.in"), "infosys.co.in")
        self.assertEqual(get_root_domain("https://jobs.lever.co/swiggy"), "lever.co")
        self.assertEqual(canonicalize_url("https://acme.com/careers/?utm_source=x#top"), "https://acme.com/careers")
        self.assertFalse(is_safe_public_url("http://127.0.0.1:8080/jobs")[0])
        self.assertFalse(is_safe_public_url("http://169.254.169.254/latest/meta-data")[0])
        self.assertTrue(is_safe_public_url("https://boards.greenhouse.io/anthropic")[0])

    def test_robots_disallow_and_antibot_not_empty(self) -> None:
        client = FakeHttpClient(
            {
                "https://blocked.example.com/robots.txt": HttpResponseData(
                    url="https://blocked.example.com/robots.txt",
                    final_url="https://blocked.example.com/robots.txt",
                    status_code=200,
                    text="User-agent: *\nDisallow: /careers\n",
                ),
                "https://waf.example.com/robots.txt": HttpResponseData(
                    url="https://waf.example.com/robots.txt",
                    final_url="https://waf.example.com/robots.txt",
                    status_code=404,
                ),
                "https://waf.example.com/careers": HttpResponseData(
                    url="https://waf.example.com/careers",
                    final_url="https://waf.example.com/careers",
                    status_code=403,
                    text="Attention Required! | Cloudflare",
                ),
            }
        )
        checker = RobotsPolicyChecker(client)
        sources_disallowed = discover_career_sources_for_company(
            {"id": "COMP-T1", "name": "Blocked Corp", "careers_url": "https://blocked.example.com/careers"},
            client,
            checker,
        )
        self.assertEqual(len(sources_disallowed), 1)
        self.assertEqual(sources_disallowed[0].support_status, "restricted")
        self.assertFalse(sources_disallowed[0].robots_allowed)
        self.assertNotIn("https://blocked.example.com/careers", client.requested_urls)

        sources_waf = discover_career_sources_for_company(
            {"id": "COMP-T2", "name": "WAF Corp", "careers_url": "https://waf.example.com/careers"},
            client,
            checker,
        )
        self.assertEqual(sources_waf[0].support_status, "restricted")
        self.assertEqual(sources_waf[0].http_status, 403)

    def test_ats_discovery_and_greenhouse_extraction_no_fabrication(self) -> None:
        ats = detect_ats_from_url("https://job-boards.greenhouse.io/razorpay/jobs/12345")
        self.assertIsNotNone(ats)
        self.assertEqual(ats[0], "greenhouse_api")
        self.assertEqual(ats[2], "razorpay")

        gh_payload = json.dumps(
            {
                "jobs": [
                    {
                        "id": 99123,
                        "title": "iOS Developer Intern",
                        "absolute_url": "https://boards.greenhouse.io/acmemobile/jobs/99123",
                        "location": {"name": "Bengaluru, India"},
                        "departments": [{"name": "Mobile Engineering"}],
                        "updated_at": "2026-12-20T10:00:00Z",
                        "content": "<p>Build Swift and SwiftUI iOS apps. Preferred qualifications: Combine, XCTest.</p>",
                    }
                ]
            }
        )
        client = FakeHttpClient(
            {
                "https://boards-api.greenhouse.io/robots.txt": HttpResponseData(
                    url="https://boards-api.greenhouse.io/robots.txt",
                    final_url="https://boards-api.greenhouse.io/robots.txt",
                    status_code=404,
                ),
                "https://boards-api.greenhouse.io/v1/boards/acmemobile/jobs?content=true": HttpResponseData(
                    url="https://boards-api.greenhouse.io/v1/boards/acmemobile/jobs?content=true",
                    final_url="https://boards-api.greenhouse.io/v1/boards/acmemobile/jobs?content=true",
                    status_code=200,
                    text=gh_payload,
                ),
            }
        )
        checker = RobotsPolicyChecker(client)
        res = extract_from_source(
            {"id": "COMP-ACME", "name": "Acme Mobile", "industry": "Technology"},
            {
                "id": "src-1",
                "source_url": "https://boards-api.greenhouse.io/v1/boards/acmemobile/jobs?content=true",
                "source_type": "greenhouse_api",
            },
            client,
            checker,
        )
        self.assertEqual(res.status, "ok")
        self.assertEqual(len(res.opportunities), 1)
        opp = res.opportunities[0]
        self.assertEqual(opp.job_category, "iOS Development")
        self.assertEqual(opp.country, "India")
        self.assertEqual(opp.city, "Bengaluru")
        self.assertEqual(opp.opportunity_type, "Internship")
        self.assertEqual(opp.experience_level, "Intern")
        self.assertIn("Swift", opp.required_skills)
        # Missing stipend must remain None (never fabricated!)
        self.assertIsNone(opp.stipend_amount)
        self.assertIsNone(opp.salary_min)
        self.assertIsNone(opp.application_deadline)

    def test_deduplication_and_change_tracking(self) -> None:
        opp = build_normalized_opportunity(
            company_id="COMP-1",
            company_name="Beta Systems",
            company_industry="Software",
            title="Frontend React Developer",
            raw_description="Remote role working with React and TypeScript.",
            original_source_url="https://api.lever.co/v0/postings/beta?mode=json",
            official_application_url="https://jobs.lever.co/beta/abc-123",
            source_type="lever_api",
            ats_job_id="abc-123",
            location_raw="Remote",
        )
        fp = compute_dedup_fingerprint(
            company_id=opp.company_id,
            title=opp.title,
            ats_job_id=opp.ats_job_id,
            source_type=opp.source_type,
        )
        existing_row = {
            "id": "uuid-1",
            "company_id": "COMP-1",
            "source_type": "lever_api",
            "ats_job_id": "abc-123",
            "dedup_fingerprint": fp,
            "title": "Frontend React Developer",
            "normalized_title": normalize_title_key("Frontend React Developer"),
            "country": None,
            "city": None,
            "work_mode": "Remote",
            "opportunity_type": "Full-time Job",
            "experience_level": None,
            "required_skills": ["React", "TypeScript"],
            "compensation_raw": None,
            "application_deadline": None,
            "official_application_url": "https://jobs.lever.co/beta/abc-123",
            "verification_status": "VERIFIED",
        }
        hit = find_existing_match(
            opp,
            {fp: existing_row},
            {("COMP-1", "lever_api", "abc-123"): existing_row},
            {},
        )
        self.assertIsNotNone(hit)
        diff = compute_opportunity_diff(
            existing_row,
            {**existing_row, "title": "Senior Frontend React Developer"},
        )
        self.assertIn("title", diff)

    def test_independent_verification_verdicts(self) -> None:
        client = FakeHttpClient(
            {
                "https://boards.greenhouse.io/acme/jobs/1": HttpResponseData(
                    url="https://boards.greenhouse.io/acme/jobs/1",
                    final_url="https://boards.greenhouse.io/acme/jobs/1",
                    status_code=200,
                    text="<h1>Backend Java Engineer</h1><p>Apply now for Java backend systems.</p>",
                ),
                "https://boards.greenhouse.io/acme/jobs/404": HttpResponseData(
                    url="https://boards.greenhouse.io/acme/jobs/404",
                    final_url="https://boards.greenhouse.io/acme/jobs/404",
                    status_code=404,
                    text="Sorry, we couldn't find that job.",
                ),
                "https://acme.com/careers/blocked": HttpResponseData(
                    url="https://acme.com/careers/blocked",
                    final_url="https://acme.com/careers/blocked",
                    status_code=403,
                    text="Access denied Cloudflare",
                ),
                "https://acme.com/careers/200-empty": HttpResponseData(
                    url="https://acme.com/careers/200-empty",
                    final_url="https://acme.com/careers/200-empty",
                    status_code=200,
                    text="<html><body>Welcome to random marketing text</body></html>",
                ),
                "https://acme.com/careers/hijack": HttpResponseData(
                    url="https://acme.com/careers/hijack",
                    final_url="https://shady-third-party-apply.biz/pay-fee",
                    status_code=200,
                    redirect_chain=[{"url": "https://acme.com/careers/hijack", "status": 302, "location": "https://shady-third-party-apply.biz/pay-fee"}],
                    text="Pay fee to apply",
                ),
            }
        )

        v_ok = verify_opportunity_listing(
            company_careers_url="https://acme.com/careers",
            original_source_url="https://boards-api.greenhouse.io/v1/boards/acme/jobs?content=true",
            official_application_url="https://boards.greenhouse.io/acme/jobs/1",
            title="Backend Java Engineer",
            source_type="greenhouse_api",
            discovered_from_official_site=True,
            http_client=client,
        )
        self.assertEqual(v_ok.status, "VERIFIED")

        v_closed = verify_opportunity_listing(
            company_careers_url="https://acme.com/careers",
            original_source_url="https://boards-api.greenhouse.io/v1/boards/acme/jobs?content=true",
            official_application_url="https://boards.greenhouse.io/acme/jobs/404",
            title="Expired Job",
            source_type="greenhouse_api",
            discovered_from_official_site=True,
            http_client=client,
        )
        self.assertEqual(v_closed.status, "CLOSED")

        v_expired_deadline = verify_opportunity_listing(
            company_careers_url="https://acme.com/careers",
            original_source_url="https://acme.com/careers",
            official_application_url="https://boards.greenhouse.io/acme/jobs/1",
            title="Old Job",
            application_deadline="2020-01-01T00:00:00Z",
            http_client=client,
        )
        self.assertEqual(v_expired_deadline.status, "CLOSED")

        v_blocked = verify_opportunity_listing(
            company_careers_url="https://acme.com/careers",
            original_source_url="https://acme.com/careers",
            official_application_url="https://acme.com/careers/blocked",
            title="Blocked Job",
            http_client=client,
        )
        self.assertEqual(v_blocked.status, "NEEDS_RECHECK")

        # HTTP 200 without job content or official ATS signal must NOT become VERIFIED
        v_empty_200 = verify_opportunity_listing(
            company_careers_url="https://acme.com/careers",
            original_source_url="https://acme.com/careers",
            official_application_url="https://acme.com/careers/200-empty",
            title="Backend Rust Developer",
            source_type="official_career_page",
            http_client=client,
        )
        self.assertEqual(v_empty_200.status, "UNVERIFIED")

        v_hijack = verify_opportunity_listing(
            company_careers_url="https://acme.com/careers",
            original_source_url="https://acme.com/careers",
            official_application_url="https://acme.com/careers/hijack",
            title="Suspicious Job",
            http_client=client,
        )
        self.assertEqual(v_hijack.status, "UNVERIFIED")

        # ATS feed linking to official company brand site (when company.careers_url was an ATS board)
        client.responses["https://www.airbnb.com/careers/positions/123"] = HttpResponseData(
            url="https://www.airbnb.com/careers/positions/123",
            final_url="https://www.airbnb.com/careers/positions/123",
            status_code=200,
            text="<h1>Staff Software Engineer</h1><p>Apply now on Airbnb Careers.</p>",
        )
        v_brand = verify_opportunity_listing(
            company_careers_url="https://job-boards.greenhouse.io/airbnb",
            original_source_url="https://boards-api.greenhouse.io/v1/boards/airbnb/jobs?content=true",
            official_application_url="https://www.airbnb.com/careers/positions/123",
            title="Staff Software Engineer",
            company_name="Airbnb",
            source_type="greenhouse_api",
            discovered_from_official_site=True,
            http_client=client,
        )
        self.assertEqual(v_brand.status, "VERIFIED")

        # Impersonation lookalike domain must STILL be rejected!
        v_lookalike = verify_opportunity_listing(
            company_careers_url="https://job-boards.greenhouse.io/airbnb",
            original_source_url="https://boards-api.greenhouse.io/v1/boards/airbnb/jobs?content=true",
            official_application_url="https://airbnbfakejobs.com/positions/123",
            title="Staff Software Engineer",
            company_name="Airbnb",
            source_type="greenhouse_api",
            discovered_from_official_site=True,
            http_client=client,
        )
        self.assertEqual(v_lookalike.status, "UNVERIFIED")

    def test_skips_redundant_verification_logs_when_unchanged_verified(self) -> None:
        storage = SupabaseStorage("https://example.supabase.co", "service-role-test")
        recorded: list[tuple[str, str]] = []

        def fake_request(method: str, path: str, *, params=None, json_body=None, prefer=None):
            recorded.append((method, path))
            if method == "POST" and path == "opportunities":
                return [{"id": "opp-1"}]
            return []

        storage._request = fake_request  # type: ignore[method-assign]
        row = {
            "id": "opp-1",
            "career_source_id": "src-1",
            "official_application_url": "https://boards.greenhouse.io/acme/jobs/1",
            "verification_status": "VERIFIED",
        }
        verdict_ok = VerificationVerdict(
            status="VERIFIED",
            ownership_verified=True,
            listing_present=True,
            expired=False,
            apply_url_reachable=True,
            http_status=200,
            final_url="https://boards.greenhouse.io/acme/jobs/1",
            redirect_chain=[],
            reason="Still active",
            evidence={},
        )
        storage.update_verification_result(row, verdict_ok, scraper_run_id="run-1")
        self.assertNotIn(("POST", "verification_logs"), recorded)

        verdict_closed = VerificationVerdict(
            status="CLOSED",
            ownership_verified=True,
            listing_present=False,
            expired=True,
            apply_url_reachable=False,
            http_status=404,
            final_url="https://boards.greenhouse.io/acme/jobs/1",
            redirect_chain=[],
            reason="404 Not Found",
            evidence={},
        )
        storage.update_verification_result(row, verdict_closed, scraper_run_id="run-1")
        self.assertIn(("POST", "verification_logs"), recorded)


if __name__ == "__main__":
    unittest.main()
