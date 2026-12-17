/**
 * Zero-Budget Threat Intelligence Feed Sync Script for CareerGuard
 *
 * Designed for free GitHub Actions scheduled runs (every 12h) or manual maintenance.
 * Uses only Node 22 built-ins (`fetch`, `crypto`, `zlib`) with zero paid APIs.
 *
 * Sources synced:
 * 1. Phishing.Database (MIT License) - always available without an API key
 * 2. URLhaus Community Exports (abuse.ch, free Auth-Key) - optional via URLHAUS_AUTH_KEY
 * 3. PhishTank Community Online-Valid Feed - optional via PHISHTANK_APP_KEY (or rate-limited public dump)
 *
 * OpenPhish note: OpenPhish's free community feed restricts use to personal/academic
 * research and forbids automated product detection without prior written permission,
 * so it is intentionally excluded from automated runs.
 */

import crypto from 'node:crypto';
import zlib from 'node:zlib';

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const URLHAUS_AUTH_KEY = (process.env.URLHAUS_AUTH_KEY || '').trim();
const PHISHTANK_APP_KEY = (process.env.PHISHTANK_APP_KEY || '').trim();

const PHISHING_DB_DOMAINS_URL =
  'https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-domains-ACTIVE.txt';
const PHISHING_DB_LINKS_URL =
  'https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-links-ACTIVE.txt';

// Keep Postgres free-tier storage footprint well under ~10 MB
const MAX_PHISHING_DB_DOMAINS = 15000;
const MAX_PHISHING_DB_LINKS = 5000;
const MAX_URLHAUS_ROWS = 5000;
const MAX_PHISHTANK_ROWS = 5000;
const UPSERT_BATCH_SIZE = 500;

function sha256Hex(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function normalizeUrlIndicator(raw) {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    parsed.hash = '';
    return parsed.toString().toLowerCase().slice(0, 2048);
  } catch {
    return null;
  }
}

function normalizeDomainIndicator(raw) {
  const cleaned = raw.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  if (!cleaned || !cleaned.includes('.') || cleaned.length > 253) return null;
  return cleaned;
}

async function fetchTextWithTimeout(url, headers = {}, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      return { ok: false, status: res.status, text: '' };
    }
    const text = await res.text();
    return { ok: true, status: res.status, text };
  } catch (err) {
    clearTimeout(timer);
    return { ok: false, status: 0, text: '', error: err instanceof Error ? err.message : String(err) };
  }
}

async function fetchPhishingDatabaseRows() {
  const rows = [];
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const nowIso = new Date().toISOString();

  const domRes = await fetchTextWithTimeout(PHISHING_DB_DOMAINS_URL);
  if (domRes.ok && domRes.text) {
    const lines = domRes.text.split(/\r?\n/).filter((l) => l && !l.startsWith('#'));
    for (const raw of lines.slice(-MAX_PHISHING_DB_DOMAINS)) {
      const domain = normalizeDomainIndicator(raw);
      if (!domain) continue;
      rows.push({
        source: 'phishing_database',
        indicator_type: 'domain',
        indicator_hash: sha256Hex(domain),
        indicator_value: domain,
        threat_label: 'phishing',
        metadata: { license: 'MIT', feed: 'phishing-domains-ACTIVE.txt' },
        last_synced_at: nowIso,
        expires_at: expiresAt,
      });
    }
    console.log(`[Phishing.Database] Prepared ${rows.length} domain indicator(s).`);
  } else {
    console.warn(`[Phishing.Database] Domains fetch skipped (status ${domRes.status}).`);
  }

  const linkRes = await fetchTextWithTimeout(PHISHING_DB_LINKS_URL);
  if (linkRes.ok && linkRes.text) {
    const lines = linkRes.text.split(/\r?\n/).filter((l) => l && !l.startsWith('#'));
    let linkCount = 0;
    for (const raw of lines.slice(-MAX_PHISHING_DB_LINKS)) {
      const normUrl = normalizeUrlIndicator(raw);
      if (!normUrl) continue;
      rows.push({
        source: 'phishing_database',
        indicator_type: 'url',
        indicator_hash: sha256Hex(normUrl),
        indicator_value: normUrl,
        threat_label: 'phishing',
        metadata: { license: 'MIT', feed: 'phishing-links-ACTIVE.txt' },
        last_synced_at: nowIso,
        expires_at: expiresAt,
      });
      linkCount++;
    }
    console.log(`[Phishing.Database] Prepared ${linkCount} URL indicator(s).`);
  } else {
    console.warn(`[Phishing.Database] Links fetch skipped (status ${linkRes.status}).`);
  }

  return rows;
}

async function fetchUrlhausRows() {
  if (!URLHAUS_AUTH_KEY) {
    console.log('[URLhaus] Skipped bulk export (URLHAUS_AUTH_KEY not set; free Auth-Key required by v2 API).');
    return [];
  }

  const exportUrl = `https://urlhaus-api.abuse.ch/v2/files/exports/${encodeURIComponent(URLHAUS_AUTH_KEY)}/recent.csv`;
  const res = await fetchTextWithTimeout(exportUrl, {
    'User-Agent': 'OpportunityFinder-CareerGuard/3.0 (+https://opportunityfinder.tech/career-guard)',
  });
  if (!res.ok || !res.text) {
    console.warn(`[URLhaus] Export fetch returned status ${res.status}; skipping cleanly.`);
    return [];
  }

  const rows = [];
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const nowIso = new Date().toISOString();
  const lines = res.text.split(/\r?\n/);

  for (const line of lines) {
    if (!line || line.startsWith('#')) continue;
    // CSV format: id,dateadded,url,url_status,last_online,threat,tags,urlhaus_link,reporter
    const cols = line.split('","').map((c) => c.replace(/^"|"$/g, ''));
    const rawUrl = cols[2];
    const urlStatus = (cols[3] || '').toLowerCase();
    const threat = cols[5] || 'malware_download';
    if (!rawUrl || (urlStatus && urlStatus !== 'online')) continue;
    const normUrl = normalizeUrlIndicator(rawUrl);
    if (!normUrl) continue;
    rows.push({
      source: 'urlhaus',
      indicator_type: 'url',
      indicator_hash: sha256Hex(normUrl),
      indicator_value: normUrl,
      threat_label: threat.slice(0, 100),
      metadata: { status: urlStatus || 'online' },
      last_synced_at: nowIso,
      expires_at: expiresAt,
    });
    if (rows.length >= MAX_URLHAUS_ROWS) break;
  }

  console.log(`[URLhaus] Prepared ${rows.length} online URL indicator(s).`);
  return rows;
}

async function fetchPhishTankRows() {
  if (!PHISHTANK_APP_KEY) {
    console.log('[PhishTank] Skipped bulk dump (PHISHTANK_APP_KEY not configured).');
    return [];
  }

  const ptUrl = `https://data.phishtank.com/data/${encodeURIComponent(PHISHTANK_APP_KEY)}/online-valid.json.gz`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(ptUrl, {
      headers: {
        'User-Agent': 'phishtank/opportunityfinder-careerguard',
        Accept: 'application/gzip, application/json',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      console.warn(`[PhishTank] Bulk feed returned HTTP ${res.status}; skipping cleanly.`);
      return [];
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const jsonText = zlib.gunzipSync(buf).toString('utf8');
    const items = JSON.parse(jsonText);
    if (!Array.isArray(items)) return [];

    const rows = [];
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const nowIso = new Date().toISOString();

    for (const item of items.slice(0, MAX_PHISHTANK_ROWS)) {
      if (!item || typeof item.url !== 'string') continue;
      const normUrl = normalizeUrlIndicator(item.url);
      if (!normUrl) continue;
      rows.push({
        source: 'phishtank',
        indicator_type: 'url',
        indicator_hash: sha256Hex(normUrl),
        indicator_value: normUrl,
        threat_label: 'phishing',
        metadata: { phish_id: item.phish_id ?? null, verified: item.verified ?? 'yes' },
        last_synced_at: nowIso,
        expires_at: expiresAt,
      });
    }

    console.log(`[PhishTank] Prepared ${rows.length} verified URL indicator(s).`);
    return rows;
  } catch (err) {
    clearTimeout(timer);
    console.warn(`[PhishTank] Sync skipped due to error: ${err instanceof Error ? err.message : String(err)}`);
    return [];
  }
}

async function upsertThreatRows(rows) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in environment.');
  }

  // Deduplicate within run before PostgREST batch upsert
  const uniqueMap = new Map();
  for (const row of rows) {
    uniqueMap.set(`${row.source}:${row.indicator_type}:${row.indicator_hash}`, row);
  }
  const deduped = Array.from(uniqueMap.values());

  let uploaded = 0;
  for (let i = 0; i < deduped.length; i += UPSERT_BATCH_SIZE) {
    const batch = deduped.slice(i, i + UPSERT_BATCH_SIZE);
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/career_guard_threat_feeds?on_conflict=source,indicator_type,indicator_hash`,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify(batch),
      }
    );

    if (!res.ok) {
      const msg = await res.text();
      throw new Error(`Supabase upsert failed (${res.status}): ${msg.slice(0, 300)}`);
    }
    uploaded += batch.length;
  }

  console.log(`[Supabase] Upserted ${uploaded} unique threat indicator(s).`);
}

async function main() {
  const [phishDb, urlhaus, phishTank] = await Promise.all([
    fetchPhishingDatabaseRows(),
    fetchUrlhausRows(),
    fetchPhishTankRows(),
  ]);

  const allRows = [...phishDb, ...urlhaus, ...phishTank];
  if (allRows.length === 0) {
    console.log('No threat feed rows downloaded; exiting cleanly without error.');
    return;
  }

  await upsertThreatRows(allRows);
}

main().catch((err) => {
  console.error('Threat feed sync failed:', err);
  process.exit(1);
});
