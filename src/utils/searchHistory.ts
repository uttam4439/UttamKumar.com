const DISCOVERY_HISTORY_KEY = 'of_discovery_search_history_v1';

export const HISTORY_COMMIT_DELAY_MS = 1400;
export const MIN_HISTORY_QUERY_LENGTH = 3;

/**
 * Collapses unnecessary whitespace while preserving meaningful search punctuation
 * such as UI/UX, C++, and .NET.
 */
export function normalizeSearchHistoryQuery(query: string): string {
  return query.trim().replace(/\s+/g, ' ');
}

/**
 * Validates whether a query represents a completed search suitable for Recent Searches.
 */
export function isValidSearchHistoryQuery(query: string): boolean {
  const normalized = normalizeSearchHistoryQuery(query);
  if (!normalized) return false;
  const meaningfulChars = normalized.replace(/\s+/g, '');
  if (meaningfulChars.length < MIN_HISTORY_QUERY_LENGTH) return false;
  if (!/[a-z0-9]/i.test(meaningfulChars)) return false;
  if (normalized.endsWith('/') || normalized.endsWith('\\')) return false;
  return true;
}

/**
 * Determines whether a newly finalized query extends or refines the unsubmitted
 * query previously saved during the same uninterrupted typing session.
 */
export function isSameSearchSessionContinuation(
  previousCommitted: string,
  nextQuery: string,
): boolean {
  const prev = normalizeSearchHistoryQuery(previousCommitted).toLowerCase();
  const next = normalizeSearchHistoryQuery(nextQuery).toLowerCase();
  if (!prev || !next) return false;
  if (prev === next) return true;
  if (next.startsWith(prev) || prev.startsWith(next)) return true;
  const prevHead = prev.split(/[\s/]+/)[0];
  const nextHead = next.split(/[\s/]+/)[0];
  return Boolean(prevHead && prevHead.length >= MIN_HISTORY_QUERY_LENGTH && prevHead === nextHead);
}

/** Loads valid deduplicated recent search queries from browser localStorage. */
export function loadDiscoveryHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DISCOVERY_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const deduped = new Map<string, string>();
    for (const entry of parsed) {
      if (typeof entry !== 'string') continue;
      const clean = normalizeSearchHistoryQuery(entry);
      if (!isValidSearchHistoryQuery(clean)) continue;
      const key = clean.toLowerCase();
      if (!deduped.has(key)) {
        deduped.set(key, clean);
      }
    }
    return Array.from(deduped.values()).slice(0, 6);
  } catch {
    return [];
  }
}

/** Saves a completed search query to localStorage, deduplicating case-insensitively at the top. */
export function saveDiscoveryHistory(
  query: string,
  options?: { replaceQuery?: string },
): string[] {
  const clean = normalizeSearchHistoryQuery(query);
  const current = loadDiscoveryHistory();
  if (typeof window === 'undefined' || !isValidSearchHistoryQuery(clean)) {
    return current;
  }

  const cleanLower = clean.toLowerCase();
  const replaceLower = options?.replaceQuery
    ? normalizeSearchHistoryQuery(options.replaceQuery).toLowerCase()
    : '';

  const filtered = current.filter((item) => {
    const itemLower = item.toLowerCase();
    return itemLower !== cleanLower && (!replaceLower || itemLower !== replaceLower);
  });

  const next = [clean, ...filtered].slice(0, 6);
  try {
    window.localStorage.setItem(DISCOVERY_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

/** Removes all persisted recent search queries from localStorage. */
export function clearDiscoveryHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    window.localStorage.removeItem(DISCOVERY_HISTORY_KEY);
  } catch {
    // ignore storage errors
  }
  return [];
}

export interface SearchHistoryRecorder {
  scheduleFromTyping: (rawDraft: string) => void;
  commitExplicit: (rawQuery: string) => string[];
  syncExternalQuery: () => void;
  clearAll: () => string[];
  dispose: () => void;
}

/**
 * Coordinates debounced history commits independently from live search filtering
 * so intermediate keystrokes and paused typing drafts never pollute Recent Searches.
 */
export function createSearchHistoryRecorder(
  onHistoryChange?: (items: string[]) => void,
  delayMs: number = HISTORY_COMMIT_DELAY_MS,
): SearchHistoryRecorder {
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let hasPendingEdit = false;
  let sessionCommittedQuery: string | null = null;

  const cancelPending = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  const persistQuery = (rawQuery: string, explicit: boolean): string[] | null => {
    cancelPending();
    hasPendingEdit = false;
    const clean = normalizeSearchHistoryQuery(rawQuery);
    if (!isValidSearchHistoryQuery(clean)) {
      if (!clean) {
        sessionCommittedQuery = null;
      }
      return null;
    }

    const replaceQuery =
      sessionCommittedQuery && isSameSearchSessionContinuation(sessionCommittedQuery, clean)
        ? sessionCommittedQuery
        : undefined;

    const updated = saveDiscoveryHistory(clean, { replaceQuery });
    sessionCommittedQuery = explicit ? null : clean;
    onHistoryChange?.(updated);
    return updated;
  };

  return {
    scheduleFromTyping(rawDraft: string) {
      cancelPending();
      const clean = normalizeSearchHistoryQuery(rawDraft);
      if (!clean) {
        hasPendingEdit = false;
        sessionCommittedQuery = null;
        return;
      }

      hasPendingEdit = true;
      if (!isValidSearchHistoryQuery(clean)) return;

      timerId = setTimeout(() => {
        timerId = null;
        if (!hasPendingEdit) return;
        persistQuery(clean, false);
      }, delayMs);
    },

    commitExplicit(rawQuery: string) {
      const updated = persistQuery(rawQuery, true);
      return updated ?? loadDiscoveryHistory();
    },

    syncExternalQuery() {
      cancelPending();
      hasPendingEdit = false;
      sessionCommittedQuery = null;
    },

    clearAll() {
      cancelPending();
      hasPendingEdit = false;
      sessionCommittedQuery = null;
      const cleared = clearDiscoveryHistory();
      onHistoryChange?.(cleared);
      return cleared;
    },

    dispose() {
      cancelPending();
    },
  };
}
