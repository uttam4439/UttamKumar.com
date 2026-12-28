#!/usr/bin/env node
/**
 * Google Indexing API Notifier for Eligible JobPosting URLs ONLY
 *
 * Strictly complies with Google Indexing API eligibility policy:
 * - Only notifies `URL_UPDATED` for individual `/opportunities/:slug` detail pages that
 *   pass `isOpportunityEligibleForJobPostingSchema(...)` (complete JobPosting JSON-LD).
 * - Only notifies `URL_DELETED` for previously published `/opportunities/:slug` URLs
 *   that transitioned to expired, closed, or NEEDS_RECHECK.
 * - NEVER submits Homepage, `/companies/*`, `/categories/*`, `/jobs`, or static pages.
 *
 * Requires zero external paid SDKs — uses native Node crypto RS256 Service Account JWT.
 *
 * Usage:
 *   node scripts/google-indexing-notify.mjs --dry-run
 *   GOOGLE_INDEXING_SERVICE_ACCOUNT_JSON='...' node scripts/google-indexing-notify.mjs --limit=40
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  buildJobPostingIndexingPlan,
} from '../src/utils/jobPostingSeo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OPPS_PATH = path.join(ROOT, 'src', 'data', 'verifiedOpportunities.json');
const DEFAULT_STATE_FILE = path.join(ROOT, 'scripts', '.indexing-state.json');

const INDEXING_SCOPE = 'https://www.googleapis.com/auth/indexing';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const PUBLISH_ENDPOINT = 'https://indexing.googleapis.com/v3/urlNotifications:publish';

function parseArgs(argv) {
  const args = {
    dryRun: false,
    limit: 40,
    stateFile: DEFAULT_STATE_FILE,
  };
  for (const arg of argv) {
    if (arg === '--dry-run') args.dryRun = true;
    else if (arg.startsWith('--limit=')) {
      const parsed = Number.parseInt(arg.slice('--limit='.length), 10);
      if (Number.isFinite(parsed) && parsed > 0) args.limit = Math.min(parsed, 180);
    } else if (arg.startsWith('--state-file=')) {
      args.stateFile = path.resolve(arg.slice('--state-file='.length));
    }
  }
  return args;
}

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function createSignedJwt(clientEmail, privateKeyPem) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: clientEmail,
      scope: INDEXING_SCOPE,
      aud: TOKEN_ENDPOINT,
      exp: now + 3600,
      iat: now,
    }),
  );
  const unsigned = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const signature = base64Url(signer.sign(privateKeyPem));
  return `${unsigned}.${signature}`;
}

async function fetchGoogleAccessToken(serviceAccount) {
  const assertion = createSignedJwt(serviceAccount.client_email, serviceAccount.private_key);
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });

  const resp = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`OAuth token exchange failed (HTTP ${resp.status}): ${errText}`);
  }
  const data = await resp.json();
  if (!data.access_token) {
    throw new Error('OAuth response did not contain access_token');
  }
  return data.access_token;
}

async function publishIndexingNotification(accessToken, url, type) {
  const resp = await fetch(PUBLISH_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ url, type }),
  });
  const text = await resp.text();
  if (!resp.ok) {
    return { ok: false, status: resp.status, body: text };
  }
  return { ok: true, status: resp.status, body: text };
}

export { buildJobPostingIndexingPlan as buildIndexingPlan };

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rawOpportunities = fs.existsSync(OPPS_PATH)
    ? JSON.parse(fs.readFileSync(OPPS_PATH, 'utf-8'))
    : [];

  let prevState = {};
  if (fs.existsSync(args.stateFile)) {
    try {
      prevState = JSON.parse(fs.readFileSync(args.stateFile, 'utf-8'));
    } catch {
      prevState = {};
    }
  }

  const { eligibleUrls, notifications } = buildJobPostingIndexingPlan(
    rawOpportunities,
    prevState,
  );
  const batch = notifications.slice(0, args.limit);

  console.log(
    `Indexing plan: ${eligibleUrls.size} strictly qualifying JobPosting URLs; ${notifications.length} pending notifications (batch cap ${args.limit}).`,
  );

  if (args.dryRun) {
    console.log('Dry-run sample (URL_UPDATED / URL_DELETED strictly restricted to /opportunities/*):');
    for (const item of batch.slice(0, 15)) {
      console.log(`  [${item.type}] ${item.url}`);
    }
    return;
  }

  const rawCreds = (process.env.GOOGLE_INDEXING_SERVICE_ACCOUNT_JSON || '').trim();
  if (!rawCreds) {
    console.log(
      'ℹ GOOGLE_INDEXING_SERVICE_ACCOUNT_JSON is not set; skipping live Google Indexing API calls.',
    );
    return;
  }

  if (batch.length === 0) {
    console.log('✓ All qualifying JobPosting URLs are already up to date.');
    return;
  }

  const serviceAccount = JSON.parse(rawCreds);
  const accessToken = await fetchGoogleAccessToken(serviceAccount);
  const nextState = { ...prevState };
  let successCount = 0;
  let failureCount = 0;

  for (const item of batch) {
    const res = await publishIndexingNotification(accessToken, item.url, item.type);
    if (res.ok) {
      successCount += 1;
      if (item.type === 'URL_DELETED') {
        delete nextState[item.url];
      } else {
        nextState[item.url] = item.fingerprint;
      }
    } else {
      failureCount += 1;
      console.warn(`! Indexing notification failed (${item.type} ${item.url}): HTTP ${res.status} ${res.body}`);
    }
  }

  fs.writeFileSync(args.stateFile, `${JSON.stringify(nextState, null, 2)}\n`, 'utf-8');
  console.log(`✓ Dispatched ${successCount} notifications (${failureCount} failed).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  void main();
}


