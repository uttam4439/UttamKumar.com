/**
 * Supabase PostgREST & Edge Functions Client
 *
 * - Supports modern `sb_publishable_...` keys (apikey header only) and legacy JWT anon keys
 * - Respects Vitest offline isolation unless VITE_TEST_LIVE_NETWORK is explicitly enabled
 * - Disables browser & in-memory query caching in DEV so DB edits surface immediately
 */

function getSupabaseCredentials(): { url: string; anonKey: string; isDev: boolean } {
  return {
    url: (import.meta.env.VITE_SUPABASE_URL || '').trim(),
    anonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim(),
    isDev: Boolean(import.meta.env?.DEV),
  };
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const queryCache = new Map<string, CacheEntry<unknown>>();
const inFlightGetRequests = new Map<string, Promise<{ data: unknown; error: Error | null }>>();
const DEFAULT_PROD_CACHE_TTL_MS = 60_000;

export function getQueryCacheTtlMs(): number {
  return getSupabaseCredentials().isDev ? 0 : DEFAULT_PROD_CACHE_TTL_MS;
}

export function getCachedQuery<T>(key: string): T | null {
  const ttl = getQueryCacheTtlMs();
  if (ttl <= 0) return null;
  const entry = queryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    queryCache.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCachedQuery<T>(key: string, value: T, customTtlMs?: number): void {
  const ttl = customTtlMs ?? getQueryCacheTtlMs();
  if (ttl <= 0) return;
  queryCache.set(key, { value, expiresAt: Date.now() + ttl });
}

export function invalidateQueryCache(prefix?: string): void {
  if (!prefix) {
    queryCache.clear();
    return;
  }
  for (const key of queryCache.keys()) {
    if (key.startsWith(prefix)) {
      queryCache.delete(key);
    }
  }
}

export interface SupabaseConfigStatus {
  isConfigured: boolean;
  url?: string;
  keyType?: 'publishable' | 'legacy_jwt';
}

export function isJwtKey(key: string): boolean {
  return key.split('.').length === 3 && key.startsWith('eyJ');
}

export function getSupabaseStatus(): SupabaseConfigStatus {
  // Keep unit tests deterministic offline unless live network testing is explicitly enabled
  if (
    typeof import.meta !== 'undefined' &&
    import.meta.env?.VITEST &&
    !import.meta.env.VITE_TEST_LIVE_NETWORK
  ) {
    return { isConfigured: false };
  }

  const { url: supabaseUrl, anonKey: supabaseAnonKey } = getSupabaseCredentials();
  const isConfigured = Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      supabaseUrl.startsWith('http') &&
      supabaseAnonKey.length > 20
  );

  return {
    isConfigured,
    url: isConfigured ? supabaseUrl.replace(/\/+$/, '') : undefined,
    keyType: isConfigured ? (isJwtKey(supabaseAnonKey) ? 'legacy_jwt' : 'publishable') : undefined,
  };
}

function buildSupabaseHeaders(extra?: HeadersInit): Headers {
  const { anonKey: supabaseAnonKey } = getSupabaseCredentials();
  const headers = new Headers(extra || {});
  headers.set('apikey', supabaseAnonKey);
  // Modern sb_publishable_... keys must NOT be sent on Authorization: Bearer (fails JWT check).
  // Only include Bearer token when using a real JWT anon key.
  if (isJwtKey(supabaseAnonKey) && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${supabaseAnonKey}`);
  }
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return headers;
}

/**
 * Executes a resilient PostgREST query against Supabase with a 6-second timeout.
 */
export async function postgrestFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<{ data: T | null; error: Error | null }> {
  const status = getSupabaseStatus();

  if (!status.isConfigured || !status.url) {
    return {
      data: null,
      error: new Error('Supabase credentials are not configured or invalid.'),
    };
  }

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const isRead = !options.method || options.method.toUpperCase() === 'GET';
  const cacheKey = `pg:${cleanPath}`;

  if (isRead) {
    const cached = getCachedQuery<T>(cacheKey);
    if (cached !== null) {
      return { data: cached, error: null };
    }
    const existingFlight = inFlightGetRequests.get(cacheKey);
    if (existingFlight) {
      return existingFlight as Promise<{ data: T | null; error: Error | null }>;
    }
  }

  const url = `${status.url}/rest/v1${cleanPath}`;

  const runRequest = async (): Promise<{ data: T | null; error: Error | null }> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    try {
      const response = await fetch(url, {
        ...options,
        headers: buildSupabaseHeaders(options.headers),
        cache: getSupabaseCredentials().isDev ? 'no-store' : options.cache,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errText = await response.text();
        return {
          data: null,
          error: new Error(`PostgREST error ${response.status}: ${errText}`),
        };
      }

      const json = (await response.json()) as T;
      if (isRead) {
        setCachedQuery(cacheKey, json);
      } else {
        invalidateQueryCache('pg:');
      }
      return { data: json, error: null };
    } catch (err) {
      clearTimeout(timeoutId);
      return {
        data: null,
        error: err instanceof Error ? err : new Error('Network request failed'),
      };
    } finally {
      if (isRead) {
        inFlightGetRequests.delete(cacheKey);
      }
    }
  };

  if (isRead) {
    const flight = runRequest();
    inFlightGetRequests.set(cacheKey, flight as Promise<{ data: unknown; error: Error | null }>);
    return flight;
  }

  return runRequest();
}

/**
 * Invokes a Supabase Edge Function cleanly with publishable-key support, timeout, and dev no-store caching.
 */
export async function invokeEdgeFunction<T>(
  functionName: string,
  body: unknown,
  options?: { fetchImpl?: typeof fetch; timeoutMs?: number }
): Promise<{ data: T | null; statusCode: number; error: Error | null }> {
  const status = getSupabaseStatus();
  const fetchFn = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? 7500;

  if (!status.isConfigured || !status.url) {
    return {
      data: null,
      statusCode: 0,
      error: new Error('Supabase URL or publishable key is not configured.'),
    };
  }

  const endpoint = `${status.url}/functions/v1/${functionName.replace(/^\/+/, '')}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  try {
    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers: buildSupabaseHeaders(),
      cache: getSupabaseCredentials().isDev ? 'no-store' : 'default',
      signal: controller.signal,
      body: JSON.stringify(body),
    });

    clearTimeout(timer);

    const text = await response.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      const errMsg =
        (parsed && typeof parsed.error === 'string' && parsed.error) ||
        `Edge Function "${functionName}" failed with HTTP ${response.status}`;
      console.warn('[SupabaseEdge]', {
        functionName,
        statusCode: response.status,
        durationMs: Date.now() - startedAt,
        error: errMsg,
      });
      return {
        data: null,
        statusCode: response.status,
        error: new Error(errMsg),
      };
    }

    if (!parsed) {
      const parseErr = `Edge Function "${functionName}" returned empty or non-JSON response (HTTP ${response.status}).`;
      console.warn('[SupabaseEdge]', {
        functionName,
        statusCode: response.status,
        durationMs: Date.now() - startedAt,
        error: parseErr,
      });
      return {
        data: null,
        statusCode: response.status,
        error: new Error(parseErr),
      };
    }

    return {
      data: parsed as T,
      statusCode: response.status,
      error: null,
    };
  } catch (err) {
    clearTimeout(timer);
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const message = isAbort
      ? `Backend verification request timed out after ${timeoutMs}ms.`
      : err instanceof Error
      ? err.message
      : 'Network request failed';
    console.warn('[SupabaseEdge]', {
      functionName,
      statusCode: 0,
      durationMs: Date.now() - startedAt,
      error: message,
    });
    return {
      data: null,
      statusCode: 0,
      error: new Error(message),
    };
  }
}
