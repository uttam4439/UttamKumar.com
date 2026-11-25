# Opportunity Finder

> **"0 ₹ TO GET A JOB"**  
> **"I FIND OPPORTUNITIES. YOU JUST APPLY."**  
> *No middlemen. No application fees. Just direct access to official company career pages.*

**Opportunity Finder** is a curated career discovery platform built to help students, fresh graduates, interns, and professionals discover official corporate career pages and apply directly on company websites.

Opportunity Finder is **NOT** a recruitment portal, job application platform, or middleman service. We do not collect resumes, candidate profiles, or application fees. Our primary responsibility is discovering, organizing, categorizing, and displaying authentic official company career-page links.

---

## How the Platform Works

1. **Owner-Curated Directory**: The website owner verifies and curates authentic corporate career-page URLs.
2. **19+ Career Categories**: Companies are organized into relevant, multi-category segments.
3. **Interest-Based Discovery**: Visitors browse categories or search by role, company name, skill, or industry.
4. **Direct Application**: Users click **"Explore Careers ↗"** or **"Apply on Official Website ↗"** and are redirected to the company's official careers portal in a new browser tab.

---

## 19 Career Categories

Companies can belong to multiple relevant categories:

- Software Development
- Web Development
- Mobile Application Development
- iOS Development
- Android Development
- Animation & VFX
- Graphic Design
- UI/UX Design
- Artificial Intelligence & Machine Learning
- Data Science & Analytics
- Cybersecurity
- Cloud & DevOps
- Quality Assurance & Testing
- Product Management
- Digital Marketing
- Business & Management
- Human Resources
- Internships
- Graduate & Fresher Opportunities

---

## Data Architecture

- **Company Career Directory** (`src/data/companies.json`): Persistent company records with name, description, industry, multiple assigned categories, verified official careers URL, hiring regions, work modes, and last-verified timestamps.
- **Vacancy Drops** (`src/data/jobs.json`): Maintained separately from company directory records for specific opportunity highlights.
- **Data Integrity Standards**: All development records are clearly marked as `Sample` data with safe placeholder URLs. No unverified company links are fabricated.

---

## Tech Stack

- **Frontend**: React 19 + TypeScript
- **Routing**: React Router v7 (`BrowserRouter` + GitHub Pages `404.html` SPA fallback)
- **Build Tool**: Vite 6
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React
- **Testing**: Vitest
- **CI/CD & Hosting**: GitHub Actions + GitHub Pages

---

## Project Structure

```text
├── .github/workflows/deploy.yml   # GitHub Pages build, test, and deploy workflow
├── public/favicon.svg             # App icon
├── src/
│   ├── components/                # Reusable UI components (Navbar, Hero, FilterPanel, JobCard, etc.)
│   ├── data/
│   │   ├── jobs.json              # Structured job listings database
│   │   └── jobsRepository.ts      # Typed dataset export
│   ├── pages/                     # Route views (Home, Jobs, JobDetails, About)
│   ├── types/job.ts               # TypeScript domain types
│   ├── utils/
│   │   ├── jobFilters.ts          # Filtering, sorting, and category/company aggregation
│   │   ├── jobSearch.ts           # Multi-token keyword search
│   │   ├── jobValidation.ts       # URL validation, deadline expiration, duplicate checks
│   │   ├── theme.ts               # Light/Dark mode persistence hook
│   │   └── __tests__/jobs.test.ts # Unit tests for business logic and dataset integrity
│   ├── App.tsx                    # Router and layout shell
│   ├── index.css                  # Tailwind CSS v4 + adaptive theme tokens
│   └── main.tsx                   # Application entry point
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Local Development

### Prerequisites

- Node.js 20+ (tested on Node 24)
- npm 10+

### Setup & Commands

```bash
# Install dependencies
npm install

# Start local development server (uses default base or override VITE_BASE_PATH=/)
VITE_BASE_PATH=/ npm run dev

# Run unit tests
npm test

# Type-check TypeScript
npm run typecheck

# Build production bundle
npm run build

# Preview built production bundle locally
VITE_BASE_PATH=/ npm run preview
```

---

## Adding or Updating Job Listings

Edit `src/data/jobs.json`. Follow the data integrity rules:

- Do **not** fabricate real job openings. Keep `isSample: true` on sample development records.
- Every real listing must include a verified official HTTPS `applicationUrl` and `sourceUrl`.
- Keep dates in `YYYY-MM-DD` format (`postedDate`, `lastVerified`, `applicationDeadline`).
- Run `npm test` after editing `jobs.json` to automatically verify there are no duplicate IDs, duplicate URLs, invalid URLs, or malformed dates.

---

## GitHub Pages Deployment

The repository includes `.github/workflows/deploy.yml` configured for automated deployment from `main`:

1. Push your code to the `main` branch on GitHub.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. The workflow runs `npm test`, `npm run typecheck`, configures the Vite `VITE_BASE_PATH` automatically from `actions/configure-pages` (supporting both `https://<user>.github.io/<repo>/` and custom domains like `UttamKumar.com`), builds `dist/`, generates `dist/404.html` for direct SPA route access, and deploys to GitHub Pages.

---

**Project Owner:** Uttam Kumar
