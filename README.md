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
# Install dependencies using committed lockfile
npm ci

# Start local development server (defaults to /UttamKumar.com/ or override VITE_BASE_PATH=/)
npm run dev

# Run unit tests
npm test

# Type-check TypeScript
npm run typecheck

# Build production bundle
npm run build

# Preview built production bundle locally
npm run preview
```

### Environment Variables

Copy `.env.example` to `.env` to configure optional external services:

```bash
cp .env.example .env
```

| Variable | Description | Default / Fallback |
|---|---|---|
| `VITE_BASE_PATH` | Base path for GitHub Pages or custom domain | `/UttamKumar.com/` (Project Pages) or `/` (Root domain) |
| `VITE_GOOGLE_SCRIPT_URL` | Deployed Google Apps Script Web App URL for Google Sheets | Offline fallback to `localStorage` |
| `VITE_SUPABASE_URL` | Supabase project URL (optional PostgreSQL backend) | Offline fallback |
| `VITE_SUPABASE_ANON_KEY` | Supabase public anonymous API key | Offline fallback |

> **Security Note:** Vite variables prefixed with `VITE_` are embedded in the public client bundle. Never store secret or service-role keys here.

---

## Adding or Updating Job & Company Listings

- **Companies** (`src/data/companies.json`): 150+ verified corporate entries. Run `npm test` after editing to validate unique IDs, HTTPS URLs, and ISO dates.
- **Jobs** (`src/data/jobs.json`): Sample & highlight opportunities. Keep `isSample: true` for mock development records.
- Run `npm test` to automatically check for duplicate IDs, dead domains, or malformed fields.

---

## GitHub Pages Deployment

The repository includes `.github/workflows/deploy.yml` configured for automated deployment from `main`:

### 1. Required GitHub Repository Settings
1. Open your repository on GitHub: `https://github.com/uttam4439/UttamKumar.com`.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions** (not "Deploy from a branch").
4. Under **Settings → Secrets and variables → Actions** (optional):
   - Add `VITE_GOOGLE_SCRIPT_URL` under **Variables** if you want production submissions routed to your Google Sheet.

### 2. Deployment Pipeline
The workflow triggers automatically on push to `main` and supports manual trigger (`workflow_dispatch`):
1. Checks out repository and sets up Node.js 22.
2. Installs clean dependencies via `npm ci`.
3. Runs test suite (`npm test`) and TypeScript checks (`npm run typecheck`).
4. Automatically calculates base path with `actions/configure-pages` (`/UttamKumar.com/` or `/` for custom domains).
5. Compiles production bundle with Vite and generates `dist/404.html` for client-side routing fallback.
6. Deploys to GitHub Pages via `actions/deploy-pages`.

### 3. Verification & Troubleshooting
- **Verify Live Site**: Visit `https://uttam4439.github.io/UttamKumar.com/`. Verify route navigation to `/companies`, `/about`, and `/contact`.
- **404 on Direct Link / Refresh**: Ensure `dist/404.html` is generated (handled automatically by `githubPagesSpaFallbackPlugin` in `vite.config.ts`).
- **Asset Loading Failures**: Verify `VITE_BASE_PATH` is set to `/UttamKumar.com/` (or `/` if using a custom CNAME domain).
- **Workflow Permissions Error**: Ensure **Settings → Actions → General → Workflow permissions** is set to "Read and write permissions" or default with ID token enabled.

---

**Project Owner:** Uttam Kumar
