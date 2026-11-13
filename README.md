# Opportunity Finder

> **No middleman. No application fees. Just opportunities.**

**Opportunity Finder** is a free, static-first job discovery platform built to help students, fresh graduates, interns, and experienced professionals find corporate opportunities and apply directly through official company websites.

Opportunity Finder is **not** a recruitment agency, consultancy, or hiring intermediary. It does not collect resumes, personal candidate information, application forms, or fees.

---

## Key Features

- **Direct Official Redirection**: Every listing validates HTTP/HTTPS official career URLs and links directly to the employer's careers page in a new tab.
- **Dynamic Search**: Instant keyword matching across job title, company name, skills, location, category, and eligibility.
- **Multi-Dimensional Filtering & Sorting**:
  - Filter by Job Type, Experience, Location (`India`, `Remote`, cities), Work Mode, Category, and Active/Expired status.
  - Sort by Latest Posted Date or Company Name (A–Z).
  - URL query synchronization for shareable search results.
- **Verification & Expiration Transparency**: Distinguishes `active`, `expired` (explicitly marked or past `applicationDeadline`), `unverified`, and clearly labeled MVP `Sample Data` records.
- **Light & Dark Mode**: Calm, accessible adaptive color system respecting system preference with a manual theme toggle.
- **Static-First Architecture**: Powered by a structured JSON dataset (`src/data/jobs.json`) with zero backend dependencies or mandatory sign-in.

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
