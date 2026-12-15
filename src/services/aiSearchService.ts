/**
 * AI Hybrid Search Frontend Service
 *
 * Connects the UI search experience to the Supabase Edge Function `ai-hybrid-search`,
 * which executes PostgreSQL full-text search + pgvector (gte-small 384-dim) semantic
 * search + pg_trgm fuzzy matching + structured filters ranked by Reciprocal Rank Fusion.
 */

import type { Company } from '../types/company';
import type { StructuredSearchIntent, UiExplicitFilters } from '../utils/searchIntentParser';
import { getCachedQuery, invokeEdgeFunction, setCachedQuery } from './supabaseClient';

export interface AiSearchCompany extends Company {
  companyType?: string;
  technologies?: string[];
  jobRoles?: string[];
  countries?: string[];
  opportunityTypes?: string[];
  experienceLevels?: string[];
}

export interface AiSearchMatchInfo {
  rrfScore: number;
  primaryReason: string;
  reasons: string[];
  signals: string[];
  matchedExact: boolean;
  matchedFts: boolean;
  matchedSemantic: boolean;
}

export interface AiSearchResultItem {
  company: AiSearchCompany;
  match: AiSearchMatchInfo;
}

export interface AiSearchResponse {
  query: string;
  intent: StructuredSearchIntent;
  meta: {
    embeddingModel: string;
    searchMode: 'hybrid_rrf_vector_fts' | 'hybrid_fts_trigram';
    totalReturned: number;
    embeddingLatencyMs: number | null;
    rpcLatencyMs: number;
    totalLatencyMs: number;
    fallbackUsed?: boolean;
    appliedTechnologies?: string[] | null;
  };
  results: AiSearchResultItem[];
  fromCache?: boolean;
}

export interface AiSearchSuggestion {
  label: string;
  query: string;
}

export const AI_SEARCH_SUGGESTIONS: AiSearchSuggestion[] = [
  { label: 'iOS companies in India', query: 'Find iOS development companies in India' },
  { label: 'Startups with Java & React', query: 'Show me startups working with Java and React' },
  { label: 'Animation & VFX studios', query: 'Find animation companies with official career pages' },
  { label: 'Software for freshers', query: 'Freshers looking for software opportunities' },
  { label: 'Remote internships', query: 'Find companies offering remote internships' },
];

const SEARCH_HISTORY_KEY = 'of_ai_search_history_v1';
const MAX_HISTORY_ITEMS = 6;

const inFlightRequests = new Map<string, Promise<{ data: AiSearchResponse | null; error: string | null; statusCode: number }>>();

function buildSearchCacheKey(query: string, filters: UiExplicitFilters, limit: number): string {
  return `ai-search:v1:${JSON.stringify({
    q: query.trim().toLowerCase(),
    f: {
      country: filters.country || 'All',
      state: filters.state || 'All',
      industry: filters.industry || 'All',
      category: filters.category || 'All',
      workMode: filters.workMode || 'All',
    },
    limit,
  })}`;
}

/**
 * Executes an AI-powered natural language hybrid search against Supabase `ai-hybrid-search`.
 * - Deduplicates identical concurrent requests
 * - Caches results for 60s in production while bypassing cache in DEV for instant testing
 */
export async function executeAiHybridSearch(params: {
  query: string;
  filters?: UiExplicitFilters;
  limit?: number;
  fetchImpl?: typeof fetch;
}): Promise<{ data: AiSearchResponse | null; error: string | null; statusCode: number }> {
  const normalizedQuery = params.query.trim().replace(/\s+/g, ' ');
  const filters = params.filters ?? {};
  const limit = params.limit ?? 24;
  const cacheKey = buildSearchCacheKey(normalizedQuery, filters, limit);

  const cached = getCachedQuery<AiSearchResponse>(cacheKey);
  if (cached) {
    return {
      data: { ...cached, fromCache: true },
      error: null,
      statusCode: 200,
    };
  }

  const existingPromise = inFlightRequests.get(cacheKey);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = (async () => {
    const { data, statusCode, error } = await invokeEdgeFunction<AiSearchResponse & { error?: string }>(
      'ai-hybrid-search',
      {
        query: normalizedQuery,
        filters,
        limit,
      },
      {
        fetchImpl: params.fetchImpl,
        timeoutMs: 12_000,
      },
    );

    if (error || !data) {
      return {
        data: null,
        error: error?.message || 'Unable to complete AI hybrid search right now.',
        statusCode,
      };
    }

    if (typeof data.error === 'string' && data.error) {
      return {
        data: null,
        error: data.error,
        statusCode,
      };
    }

    setCachedQuery(cacheKey, data);
    return {
      data: { ...data, fromCache: false },
      error: null,
      statusCode,
    };
  })();

  inFlightRequests.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}

export function loadAiSearchHistory(): string[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, MAX_HISTORY_ITEMS)
      : [];
  } catch {
    return [];
  }
}

export function saveAiSearchHistory(query: string): string[] {
  const clean = query.trim().replace(/\s+/g, ' ');
  if (!clean || typeof window === 'undefined' || !window.localStorage) {
    return loadAiSearchHistory();
  }
  const existing = loadAiSearchHistory().filter((item) => item.toLowerCase() !== clean.toLowerCase());
  const next = [clean, ...existing].slice(0, MAX_HISTORY_ITEMS);
  try {
    window.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function clearAiSearchHistory(): string[] {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(SEARCH_HISTORY_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
