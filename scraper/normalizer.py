"""Deterministic job data normalization without fabricating unavailable fields."""

from __future__ import annotations

import html
import re
from dataclasses import dataclass, field
from html.parser import HTMLParser
from typing import Any


class _TextExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self._parts: list[str] = []
        self._skip = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in ("script", "style", "noscript"):
            self._skip = True
        elif tag in ("p", "br", "li", "h1", "h2", "h3", "h4", "div", "tr"):
            self._parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag in ("script", "style", "noscript"):
            self._skip = False
        elif tag in ("p", "li", "h1", "h2", "h3", "h4", "div", "tr"):
            self._parts.append("\n")

    def handle_data(self, data: str) -> None:
        if not self._skip and data:
            self._parts.append(data)

    def text(self) -> str:
        raw = html.unescape("".join(self._parts))
        return re.sub(r"[ \t]+", " ", re.sub(r"\n{3,}", "\n\n", raw)).strip()


def strip_html(raw_html: str | None) -> str:
    if not raw_html:
        return ""
    unescaped = html.unescape(raw_html)
    if "<" not in unescaped:
        return re.sub(r"\s+", " ", unescaped).strip()
    try:
        from bs4 import BeautifulSoup  # type: ignore

        soup = BeautifulSoup(unescaped, "html.parser")
        for tag in soup(["script", "style", "noscript"]):
            tag.decompose()
        txt = soup.get_text("\n")
        return re.sub(r"\n{3,}", "\n\n", re.sub(r"[ \t]+", " ", txt)).strip()
    except ImportError:
        parser = _TextExtractor()
        parser.feed(unescaped)
        parser.close()
        return parser.text()


def normalize_title_key(title: str | None) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", " ", (title or "").lower()).strip()
    return re.sub(r"\s+", " ", cleaned)


# Curated zero-cost skill taxonomy: (Canonical Display, Regex pattern)
SKILL_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("Swift", re.compile(r"\bswift\b", re.I)),
    ("SwiftUI", re.compile(r"\bswiftui\b", re.I)),
    ("UIKit", re.compile(r"\buikit\b", re.I)),
    ("iOS", re.compile(r"\bios\b", re.I)),
    ("Objective-C", re.compile(r"\bobjective[-\s]?c\b", re.I)),
    ("Kotlin", re.compile(r"\bkotlin\b", re.I)),
    ("Android", re.compile(r"\bandroid\b", re.I)),
    ("Jetpack Compose", re.compile(r"\bjetpack\s+compose\b", re.I)),
    ("React", re.compile(r"\breact(?:\.js|js)?(?!\s+native)\b", re.I)),
    ("React Native", re.compile(r"\breact\s+native\b", re.I)),
    ("Flutter", re.compile(r"\bflutter\b", re.I)),
    ("Next.js", re.compile(r"\bnext(?:\.js|js)\b", re.I)),
    ("TypeScript", re.compile(r"\btypescript\b", re.I)),
    ("JavaScript", re.compile(r"\bjavascript\b", re.I)),
    ("HTML", re.compile(r"\bhtml5?\b", re.I)),
    ("CSS", re.compile(r"\bcss3?\b|\btailwind\b", re.I)),
    ("Java", re.compile(r"\bjava\b(?!script)", re.I)),
    ("Spring Boot", re.compile(r"\bspring\s*boot\b", re.I)),
    ("Python", re.compile(r"\bpython\b", re.I)),
    ("SQL", re.compile(r"\bsql\b|\bmysql\b", re.I)),
    ("PostgreSQL", re.compile(r"\bpostgres(?:ql)?\b", re.I)),
    ("Go", re.compile(r"\bgolang\b|\bgo\s+(?:programming|developer|engineer)\b", re.I)),
    ("Rust", re.compile(r"\brust\b", re.I)),
    ("C++", re.compile(r"(?:^|\W)c\+\+(?:$|\W)", re.I)),
    ("C#", re.compile(r"(?:^|\W)c#(?:$|\W)", re.I)),
    ("Node.js", re.compile(r"\bnode(?:\.js|js)\b", re.I)),
    ("Django", re.compile(r"\bdjango\b", re.I)),
    ("FastAPI", re.compile(r"\bfastapi\b", re.I)),
    ("GraphQL", re.compile(r"\bgraphql\b", re.I)),
    ("AWS", re.compile(r"\baws\b|\bamazon web services\b", re.I)),
    ("GCP", re.compile(r"\bgcp\b|\bgoogle cloud\b", re.I)),
    ("Azure", re.compile(r"\bazure\b", re.I)),
    ("Docker", re.compile(r"\bdocker\b", re.I)),
    ("Kubernetes", re.compile(r"\bkubernetes\b|\bk8s\b", re.I)),
    ("Terraform", re.compile(r"\bterraform\b", re.I)),
    ("PyTorch", re.compile(r"\bpytorch\b", re.I)),
    ("TensorFlow", re.compile(r"\btensorflow\b", re.I)),
    ("Machine Learning", re.compile(r"\bmachine learning\b", re.I)),
    ("LLM", re.compile(r"\bllms?\b|\blarge language model\b", re.I)),
    ("Pandas", re.compile(r"\bpandas\b", re.I)),
    ("Power BI", re.compile(r"\bpower\s*bi\b", re.I)),
    ("Tableau", re.compile(r"\btableau\b", re.I)),
    ("Excel", re.compile(r"\bmicrosoft excel\b|\bexcel\b", re.I)),
    ("Figma", re.compile(r"\bfigma\b", re.I)),
    ("UI/UX", re.compile(r"\bui\s*/\s*ux\b|\bux design\b|\bui design\b|\bproduct design\b", re.I)),
    ("Blender", re.compile(r"\bblender\b", re.I)),
    ("Maya", re.compile(r"\bautodesk maya\b|\bmaya\b", re.I)),
    ("Unreal Engine", re.compile(r"\bunreal engine\b", re.I)),
    ("AutoCAD", re.compile(r"\bautocad\b", re.I)),
    ("SolidWorks", re.compile(r"\bsolidworks\b", re.I)),
    ("CAD", re.compile(r"\bcad\b", re.I)),
    ("Playwright", re.compile(r"\bplaywright\b", re.I)),
    ("Selenium", re.compile(r"\bselenium\b", re.I)),
    ("Xcode", re.compile(r"\bxcode\b", re.I)),
]


def extract_skills(title: str, description: str) -> tuple[list[str], list[str]]:
    """Split explicit preferred/nice-to-have skills from core required/mentioned skills."""
    preferred_section = ""
    pref_match = re.search(
        r"(?:preferred qualifications|nice to have|bonus qualifications|good to have)([\s\S]{0,1200})",
        description or "",
        re.I,
    )
    if pref_match:
        preferred_section = pref_match.group(1)

    core_text = f"{title}\n{description or ''}"
    if preferred_section:
        core_text = core_text.replace(preferred_section, " ")

    req_skills: list[str] = []
    pref_skills: list[str] = []
    for canonical, pat in SKILL_PATTERNS:
        in_core = bool(pat.search(core_text))
        in_pref = bool(preferred_section and pat.search(preferred_section))
        if in_core:
            req_skills.append(canonical)
        elif in_pref:
            pref_skills.append(canonical)
    return req_skills[:14], pref_skills[:10]


CITY_COUNTRY_MAP: dict[str, tuple[str, str | None, str]] = {
    "bengaluru": ("India", "Karnataka", "Bengaluru"),
    "bangalore": ("India", "Karnataka", "Bengaluru"),
    "hyderabad": ("India", "Telangana", "Hyderabad"),
    "mumbai": ("India", "Maharashtra", "Mumbai"),
    "pune": ("India", "Maharashtra", "Pune"),
    "chennai": ("India", "Tamil Nadu", "Chennai"),
    "delhi": ("India", "Delhi NCR", "Delhi"),
    "new delhi": ("India", "Delhi NCR", "New Delhi"),
    "gurgaon": ("India", "Haryana", "Gurugram"),
    "gurugram": ("India", "Haryana", "Gurugram"),
    "noida": ("India", "Uttar Pradesh", "Noida"),
    "kolkata": ("India", "West Bengal", "Kolkata"),
    "ahmedabad": ("India", "Gujarat", "Ahmedabad"),
    "jaipur": ("India", "Rajasthan", "Jaipur"),
    "san francisco": ("United States", "California", "San Francisco"),
    "new york": ("United States", "New York", "New York"),
    "seattle": ("United States", "Washington", "Seattle"),
    "austin": ("United States", "Texas", "Austin"),
    "boston": ("United States", "Massachusetts", "Boston"),
    "chicago": ("United States", "Illinois", "Chicago"),
    "los angeles": ("United States", "California", "Los Angeles"),
    "sunnyvale": ("United States", "California", "Sunnyvale"),
    "mountain view": ("United States", "California", "Mountain View"),
    "menlo park": ("United States", "California", "Menlo Park"),
    "redmond": ("United States", "Washington", "Redmond"),
    "london": ("United Kingdom", "England", "London"),
    "berlin": ("Germany", "Berlin", "Berlin"),
    "munich": ("Germany", "Bavaria", "Munich"),
    "singapore": ("Singapore", None, "Singapore"),
    "toronto": ("Canada", "Ontario", "Toronto"),
    "vancouver": ("Canada", "British Columbia", "Vancouver"),
    "sydney": ("Australia", "New South Wales", "Sydney"),
    "dublin": ("Ireland", None, "Dublin"),
    "tokyo": ("Japan", "Tokyo", "Tokyo"),
    "dubai": ("United Arab Emirates", "Dubai", "Dubai"),
    "amsterdam": ("Netherlands", "North Holland", "Amsterdam"),
    "paris": ("France", None, "Paris"),
}

COUNTRY_ALIASES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bindia\b", re.I), "India"),
    (re.compile(r"\b(?:united states|usa|u\.s\.a?)\b", re.I), "United States"),
    (re.compile(r"\b(?:united kingdom|uk)\b", re.I), "United Kingdom"),
    (re.compile(r"\bsingapore\b", re.I), "Singapore"),
    (re.compile(r"\bgermany\b", re.I), "Germany"),
    (re.compile(r"\bcanada\b", re.I), "Canada"),
    (re.compile(r"\baustralia\b", re.I), "Australia"),
    (re.compile(r"\bireland\b", re.I), "Ireland"),
    (re.compile(r"\bjapan\b", re.I), "Japan"),
    (re.compile(r"\bnetherlands\b", re.I), "Netherlands"),
    (re.compile(r"\bfrance\b", re.I), "France"),
    (re.compile(r"\bunited arab emirates|\buae\b", re.I), "United Arab Emirates"),
]


def normalize_location_and_work_mode(
    location_raw: str | None,
    title: str = "",
    description: str = "",
    explicit_work_mode: str | None = None,
) -> tuple[str | None, str | None, str | None, str | None]:
    """Return (country, state, city, work_mode) strictly without inventing missing geo facts."""
    loc = (location_raw or "").strip()
    combined_loc = f"{loc} {title}".lower()
    country: str | None = None
    state: str | None = None
    city: str | None = None

    for key, (mapped_country, mapped_state, mapped_city) in CITY_COUNTRY_MAP.items():
        if re.search(rf"\b{re.escape(key)}\b", combined_loc):
            country = mapped_country
            state = mapped_state
            city = mapped_city
            break

    if country is None:
        for pat, canonical_country in COUNTRY_ALIASES:
            if pat.search(loc):
                country = canonical_country
                break

    if country is None and re.search(r",\s*(?:ca|ny|wa|tx|ma|il|ga|nc|co|fl|va|nj|pa)\b", loc, re.I):
        country = "United States"

    work_mode: str | None = None
    wm_source = " ".join([explicit_work_mode or "", loc, title, (description or "")[:900]])
    if re.search(r"\bhybrid\b", wm_source, re.I):
        work_mode = "Hybrid"
    elif re.search(r"\b(?:remote|work from home|wfh|distributed|anywhere)\b", wm_source, re.I):
        work_mode = "Remote"
    elif re.search(r"\b(?:onsite|on-site|in-office|in person)\b", wm_source, re.I):
        work_mode = "Onsite"
    elif city is not None:
        # Leave null unless explicitly mentioned in posting/ATS metadata? No: only label Onsite if stated, otherwise None!
        work_mode = None

    return country, state, city, work_mode


def extract_experience(title: str, description: str) -> tuple[str | None, float | None, float | None, str | None]:
    """Parse experience requirements only when grounded in source text."""
    text = f"{title}\n{description or ''}"
    lower = text.lower()

    if re.search(r"\b(?:intern|internship|co-op|summer analyst|winter intern)\b", title.lower()):
        return "Intern", 0.0, 1.0, "Internship / Student role"

    no_exp = re.search(
        r"\b(no prior experience required|0[-\s]*(?:to|-)[-\s]*(?:1|2)\s+years?|fresher|new grad(?:uate)?|entry[-\s]*level|recent graduate)\b",
        lower,
    )
    range_match = re.search(r"\b(\d{1,2})\s*(?:\+|to|-|–)\s*(\d{1,2})?\s*years?\s+(?:of\s+)?experience\b", lower)
    single_years = re.search(r"\b(?:minimum|at least|with)\s+(\d{1,2})\+?\s*years?\s+(?:of\s+)?experience\b", lower)

    if range_match:
        lo = float(range_match.group(1))
        hi = float(range_match.group(2)) if range_match.group(2) else None
        raw = range_match.group(0)
        if lo == 0 and (hi is None or hi <= 2):
            return "Fresher / Entry-level", lo, hi, raw
        if lo >= 5:
            return "Senior", lo, hi, raw
        if lo >= 2:
            return "Mid-level", lo, hi, raw
        return "Fresher / Entry-level", lo, hi, raw

    if single_years:
        lo = float(single_years.group(1))
        raw = single_years.group(0)
        if lo == 0:
            return "Fresher / Entry-level", 0.0, 1.0, raw
        if lo >= 5:
            return "Senior", lo, None, raw
        return ("Mid-level" if lo >= 2 else "Fresher / Entry-level"), lo, None, raw

    if no_exp:
        return "Fresher / Entry-level", 0.0, 1.0, no_exp.group(0)

    if re.search(r"\b(?:staff|principal|architect|director|lead|senior|sr\.|associate\s+(?:director|manager|vp|vice president)|manager)\b", title.lower()):
        return "Senior", None, None, None
    if re.search(r"\b(?:junior|jr\.|graduate|trainee|apprentice|fresher|new\s+grad|associate\s+(?:software|engineer|developer|analyst|designer|consultant|qa|sdet))\b", title.lower()):
        return "Fresher / Entry-level", 0.0, 1.0, None
    return None, None, None, None


def classify_opportunity_type(
    title: str,
    employment_type: str | None = None,
    experience_level: str | None = None,
) -> str | None:
    combined = f"{title} {employment_type or ''}".lower()
    if re.search(r"\b(?:intern|internship|co-op|industrial trainee|summer trainee)\b", combined):
        return "Internship"
    if re.search(r"\b(?:part[-\s]?time)\b", combined):
        return "Part-time"
    if re.search(r"\b(?:contract|freelance|temporary|consultant)\b", combined):
        return "Contract / Freelance"
    if experience_level == "Fresher / Entry-level" or re.search(
        r"\b(?:new grad|graduate engineer|fresher|campus hire|trainee)\b", combined
    ):
        return "Graduate / Fresher"
    if re.search(r"\b(?:full[-\s]?time|regular|permanent|salaried)\b", combined):
        return "Full-time Job"
    # Official ATS job listings without intern/contract tags are typically full-time or unspecified; keep None if completely empty
    if title.strip():
        return "Full-time Job"
    return None


def classify_domain_and_category(
    title: str,
    description: str,
    department: str | None = None,
    company_industry: str | None = None,
    skills: list[str] | None = None,
) -> tuple[str | None, str | None, str | None]:
    """Return (job_category, domain, specialization) matched accurately from title + context."""
    text = f"{title} {department or ''}".lower()
    full = f"{text} {(description or '')[:1200].lower()}"
    sk = set(skills or [])

    if re.search(r"\bios\b|\bswift(?:ui)?\b|\buikit\b", text) or (
        "iOS" in sk and "mobile" in text
    ):
        return "iOS Development", "Mobile Engineering", "iOS / Apple Platform"
    if re.search(r"\bandroid\b|\bkotlin\b|\bjetpack compose\b", text):
        return "Android Development", "Mobile Engineering", "Android Platform"
    if re.search(r"\b(?:react native|flutter|mobile)\b", text):
        return "Mobile Application Development", "Mobile Engineering", "Cross-Platform Mobile"
    if re.search(r"\b(?:ui/ux|ux/ui|product design|ux design|ui design|interaction design|figma)\b", text):
        return "UI/UX Design", "Design & Product", "UI/UX & Product Design"
    if re.search(r"\b(?:animation|vfx|3d artist|rigging|motion graphics|character animator)\b", text):
        return "Animation & VFX", "Creative & Animation", "3D / Animation / VFX"
    if re.search(r"\bgraphic design|visual designer|brand designer\b", text):
        return "Graphic Design", "Design & Creative", "Visual & Brand Design"
    if re.search(r"\b(?:data analyst|business analyst|bi analyst|analytics engineer)\b", text):
        return "Data Science & Analytics", "Data & Analytics", "Data Analysis & BI"
    if re.search(r"\b(?:data scientist|machine learning|ml engineer|ai engineer|deep learning|llm|nlp|computer vision)\b", text):
        return "Artificial Intelligence & Machine Learning", "AI & Data Science", "Applied ML & AI"
    if re.search(r"\b(?:frontend|front-end|front end|ui engineer)\b", text):
        return "Web Development", "Web Engineering", "Frontend Development"
    if re.search(r"\b(?:backend|back-end|back end|distributed systems|api engineer)\b", text):
        return "Software Development", "Software Engineering", "Backend Engineering"
    if re.search(r"\b(?:full[-\s]?stack|web developer)\b", text):
        return "Web Development", "Web Engineering", "Full-Stack Web"
    if re.search(r"\b(?:devops|sre|site reliability|cloud engineer|infrastructure|platform engineer)\b", text):
        return "Cloud & DevOps", "Cloud & Infrastructure", "DevOps & SRE"
    if re.search(r"\b(?:security|cyber|infosec|appsec|soc analyst)\b", text):
        return "Cybersecurity", "Security Engineering", "Application & Cloud Security"
    if re.search(r"\b(?:qa\b|quality assurance|sdet|test engineer|automation engineer)\b", text):
        return "Quality Assurance & Testing", "Quality Engineering", "QA & Test Automation"
    if re.search(r"\b(?:mechanical|mechatronics|robotics|cad|thermal|manufacturing|automotive|electrical|hardware)\b", text):
        return "Core Engineering", "Mechanical & Hardware Engineering", "Mechanical & Core Engineering"
    if re.search(r"\b(?:product manager|product management|apm|associate product)\b", text):
        return "Product Management", "Product", "Product Management"
    if re.search(r"\b(?:software engineer|software developer|swe|programmer|developer)\b", text):
        return "Software Development", "Software Engineering", "Software Engineering"
    if re.search(r"\b(?:marketing|seo|growth|content writer)\b", text):
        return "Digital Marketing", "Marketing & Growth", "Digital Marketing"
    if re.search(r"\b(?:hr\b|human resources|recruiter|talent acquisition)\b", text):
        return "Human Resources", "People & Talent", "Talent Acquisition"

    if company_industry and "software" in company_industry.lower():
        return "Software Development", company_industry, None
    return None, (company_industry or None), None


def extract_compensation(
    description: str,
    structured_comp: str | None = None,
) -> tuple[float | None, float | None, float | None, str | None, str | None]:
    """Extract salary/stipend numbers strictly if stated verbatim in source text."""
    text = f"{structured_comp or ''}\n{description or ''}"
    # Stipend pattern
    stipend_match = re.search(
        r"(?:stipend|monthly allowance)[:\s-]*?(₹|INR|\$|USD|€|EUR|£|GBP)?\s*([\d,]+(?:\.\d+)?)\s*(?:/\s*(?:mo|month)|per month)?",
        text,
        re.I,
    )
    if stipend_match:
        sym = (stipend_match.group(1) or "").upper()
        currency = {"₹": "INR", "INR": "INR", "$": "USD", "USD": "USD", "€": "EUR", "EUR": "EUR", "£": "GBP", "GBP": "GBP"}.get(sym)
        try:
            amt = float(stipend_match.group(2).replace(",", ""))
            if amt > 0:
                return None, None, amt, currency, stipend_match.group(0).strip()
        except ValueError:
            pass

    sal_match = re.search(
        r"(₹|INR|\$|USD|€|EUR|£|GBP)\s*([\d,]{3,9})\s*(?:[-–to]{1,4}\s*(?:₹|INR|\$|USD|€|EUR|£|GBP)?\s*([\d,]{3,9}))?\s*(?:per\s+(?:year|annum|month)|/\s*(?:yr|year|annum|mo))",
        text,
        re.I,
    )
    if sal_match:
        sym = (sal_match.group(1) or "").upper()
        currency = {"₹": "INR", "INR": "INR", "$": "USD", "USD": "USD", "€": "EUR", "EUR": "EUR", "£": "GBP", "GBP": "GBP"}.get(sym)
        try:
            lo = float(sal_match.group(2).replace(",", ""))
            hi = float(sal_match.group(3).replace(",", "")) if sal_match.group(3) else None
            return lo, hi, None, currency, sal_match.group(0).strip()
        except ValueError:
            pass

    return None, None, None, None, None


@dataclass
class NormalizedOpportunity:
    company_id: str
    company_name: str
    title: str
    original_source_url: str
    official_application_url: str
    source_type: str
    career_source_id: str | None = None
    ats_job_id: str | None = None
    external_requisition_id: str | None = None
    description: str | None = None
    job_category: str | None = None
    domain: str | None = None
    specialization: str | None = None
    required_skills: list[str] = field(default_factory=list)
    preferred_skills: list[str] = field(default_factory=list)
    experience_level: str | None = None
    min_experience_years: float | None = None
    max_experience_years: float | None = None
    experience_raw: str | None = None
    opportunity_type: str | None = None
    employment_type: str | None = None
    location_raw: str | None = None
    country: str | None = None
    state: str | None = None
    city: str | None = None
    work_mode: str | None = None
    salary_min: float | None = None
    salary_max: float | None = None
    stipend_amount: float | None = None
    currency: str | None = None
    compensation_raw: str | None = None
    application_deadline: str | None = None
    posting_date: str | None = None


def build_normalized_opportunity(
    *,
    company_id: str,
    company_name: str,
    company_industry: str | None,
    title: str,
    raw_description: str | None,
    original_source_url: str,
    official_application_url: str,
    source_type: str,
    career_source_id: str | None = None,
    ats_job_id: str | None = None,
    external_requisition_id: str | None = None,
    location_raw: str | None = None,
    department: str | None = None,
    employment_type: str | None = None,
    explicit_work_mode: str | None = None,
    posting_date: str | None = None,
    application_deadline: str | None = None,
    structured_comp: str | None = None,
) -> NormalizedOpportunity:
    clean_desc = strip_html(raw_description)
    req_skills, pref_skills = extract_skills(title, clean_desc)
    exp_level, min_exp, max_exp, exp_raw = extract_experience(title, clean_desc)
    opp_type = classify_opportunity_type(title, employment_type, exp_level)
    job_category, domain, specialization = classify_domain_and_category(
        title, clean_desc, department, company_industry, req_skills
    )
    country, state, city, work_mode = normalize_location_and_work_mode(
        location_raw, title, clean_desc, explicit_work_mode
    )
    sal_min, sal_max, stipend, currency, comp_raw = extract_compensation(clean_desc, structured_comp)

    return NormalizedOpportunity(
        company_id=company_id,
        company_name=company_name,
        career_source_id=career_source_id,
        ats_job_id=ats_job_id,
        external_requisition_id=external_requisition_id,
        title=re.sub(r"\s+", " ", html.unescape(title or "")).strip(),
        description=clean_desc[:6000] if clean_desc else None,
        job_category=job_category,
        domain=domain,
        specialization=specialization,
        required_skills=req_skills,
        preferred_skills=pref_skills,
        experience_level=exp_level,
        min_experience_years=min_exp,
        max_experience_years=max_exp,
        experience_raw=exp_raw,
        opportunity_type=opp_type,
        employment_type=employment_type,
        location_raw=location_raw.strip() if location_raw else None,
        country=country,
        state=state,
        city=city,
        work_mode=work_mode,
        salary_min=sal_min,
        salary_max=sal_max,
        stipend_amount=stipend,
        currency=currency,
        compensation_raw=comp_raw,
        application_deadline=application_deadline,
        posting_date=posting_date,
        original_source_url=original_source_url,
        official_application_url=official_application_url or original_source_url,
        source_type=source_type,
    )
