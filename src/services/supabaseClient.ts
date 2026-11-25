/**
 * Supabase PostgREST Client Architecture
 * 
 * Provides a lightweight, zero-dependency, resilient PostgREST client
 * that communicates with Supabase when environment credentials exist,
 * and handles timeouts / offline scenarios gracefully.
 */

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export interface SupabaseConfigStatus {
  isConfigured: boolean;
  url?: string;
}

export function getSupabaseStatus(): SupabaseConfigStatus {
  const isConfigured = Boolean(
    SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    SUPABASE_URL.startsWith('http') &&
    SUPABASE_ANON_KEY.length > 20
  );

  return {
    isConfigured,
    url: isConfigured ? SUPABASE_URL : undefined,
  };
}

/**
 * Executes a resilient PostgREST query against the Supabase instance.
 * Automatically injects required API key and auth headers with a 5-second timeout.
 */
export async function postgrestFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<{ data: T | null; error: Error | null }> {
  const status = getSupabaseStatus();

  if (!status.isConfigured) {
    return {
      data: null,
      error: new Error('Supabase credentials are not configured or invalid.'),
    };
  }

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${SUPABASE_URL}/rest/v1${cleanPath}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const headers = new Headers(options.headers || {});
    headers.set('apikey', SUPABASE_ANON_KEY);
    headers.set('Authorization', `Bearer ${SUPABASE_ANON_KEY}`);
    headers.set('Content-Type', 'application/json');

    const response = await fetch(url, {
      ...options,
      headers,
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
    return { data: json, error: null };
  } catch (err) {
    clearTimeout(timeoutId);
    return {
      data: null,
      error: err instanceof Error ? err : new Error('Network request failed'),
    };
  }
}
