# Google Apps Script Setup for Opportunity Finder

This directory contains the production Google Apps Script code to connect the Opportunity Finder submission form to a Google Spreadsheet.

---

## 1. Quick Setup (3 Minutes)

1. Open or create your target Google Sheet (e.g., name it `Opportunity Finder Submissions`).
2. In Google Sheets, click **Extensions > Apps Script** from the top menu.
3. Replace any default code with the contents of [`Code.js`](./Code.js).
4. Click **Save** (disk icon).

---

## 2. Deploy Web App

1. In the top right of Apps Script, click **Deploy > New deployment**.
2. Click the gear icon next to "Select type" and choose **Web app**.
3. Configure the fields:
   - **Description**: `Opportunity Finder Submissions API`
   - **Execute as**: `Me (your email)`
   - **Who has access**: `Anyone` *(Crucial: allows visitors to submit without Google login)*
4. Click **Deploy**.
5. Copy the generated **Web App URL** (format: `https://script.google.com/macros/s/AKfycbx.../exec`).

---

## 3. Configure Local & Production Environment

Add the URL to your `.env` file in the project root:

```env
VITE_GOOGLE_SCRIPT_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
```

Restart your Vite development server:
```bash
npm run dev
```

---

## 4. Spreadsheet Column Layout

The script automatically initializes and formats the headers on the first submission:

| Column # | Column Name | Sample Value |
|---|---|---|
| A | Submission ID | `SUB-20261126-7842` |
| B | Submission Date | `2026-11-26 15:30:00 IST` |
| C | Submission Type | `Official Career Page / Opportunity` |
| D | Submitter Name | `Rahul Sharma` |
| E | Email Address | `rahul@example.com` |
| F | Company Name | `Zoho Corporation` |
| G | Official Career Portal / Vacancy URL | `https://www.zoho.com/careers/` |
| H | Specialty / Category Details | `SaaS, Cloud Software, Chennai HQ` |
| I | Verification Status | `Pending` |

All new submissions arrive with **Pending** status for manual verification before public directory inclusion.
