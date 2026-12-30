# Google Apps Script Setup for Opportunity Finder

This directory contains the production Google Apps Script backend connecting `/contact` submissions to your Google Spreadsheet review queue and publishing **Approved** records directly to Supabase `public.active_opportunities`.

---

## 1. Setup Steps

1. Open your Google Spreadsheet (`1ZA-AkVh3MYg-12VMpkWKoc4S3rLwkB2nZ3sQwgFEMJU`).
2. Open **Extensions → Apps Script** and replace `Code.gs` with [`Code.js`](./Code.js).
3. Go to **Project Settings → Script properties** and add:
   - `SUPABASE_URL`: `https://hzhnkhvtamcgqglgojsg.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY`: your Supabase project service role key *(never stored in frontend code or Git)*.
4. In the editor toolbar, run `installTriggersOnce` once and authorize permissions.
5. Click **Deploy → Manage deployments → Edit → New version → Deploy** (Web app, Execute as **Me**, Who has access **Anyone**).

---

## 2. Review & Publishing Workflow

1. **Submit**: New opportunity submissions from `/contact` append to the **`Active Opportunities Queue`** tab with **`Review Status = Pending`** (never auto-published).
2. **Review**: Verify Company Name, Opportunity Title, Type, Location, Compensation, Opening/Closing dates (`YYYY-MM-DD`, Asia/Kolkata), Source URL, Application URL, Eligibility, and Description in the row.
3. **Approve & Publish**: Change **Column C (`Review Status`)** to **`Approved`** (or click **Opportunity Finder → Publish Selected Approved Row**). Apps Script validates every required field, blocks duplicates via Postgres unique constraints, sets `status = 'Active'` + `approved_at`, and records the published UUID in Column V.
4. **Reject**: Change **Column C** to **`Rejected`** to keep an entry unpublished (or unpublish a previously synced row).
5. **Auto-Expire**: Opportunities expire automatically in Postgres RLS (`Asia/Kolkata` timezone) the day after `Application End` (`application_end < today_ist`) while remaining preserved in `public.active_opportunities`.
