import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchActiveOpportunities } from '../services/activeOpportunitiesService';
import type {
  ActiveOpportunity,
  ActiveOpportunityFilters,
  ActiveOpportunitySortOption,
} from '../types/activeOpportunity';
import {
  DEFAULT_ACTIVE_FILTERS,
  extractActiveLocations,
  filterActiveOpportunities,
  sortActiveOpportunities,
} from '../utils/activeOpportunityEngine';

export interface UseActiveOpportunitiesResult {
  allOpportunities: ActiveOpportunity[];
  filteredOpportunities: ActiveOpportunity[];
  locationOptions: string[];
  loading: boolean;
  error: string | null;
  filters: ActiveOpportunityFilters;
  sortBy: ActiveOpportunitySortOption;
  setFilters: React.Dispatch<React.SetStateAction<ActiveOpportunityFilters>>;
  setSortBy: React.Dispatch<React.SetStateAction<ActiveOpportunitySortOption>>;
  resetFilters: () => void;
  reload: () => void;
}

/**
 * ViewModel hook coordinating curated Active Opportunities retrieval,
 * date-safe Asia/Kolkata filtering, and predictable sorting cleanly outside Views.
 */
export function useActiveOpportunities(
  initialFilters: Partial<ActiveOpportunityFilters> = {},
): UseActiveOpportunitiesResult {
  const [allOpportunities, setAllOpportunities] = useState<ActiveOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [filters, setFilters] = useState<ActiveOpportunityFilters>({
    ...DEFAULT_ACTIVE_FILTERS,
    ...initialFilters,
  });
  const [sortBy, setSortBy] = useState<ActiveOpportunitySortOption>('closing_soonest');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    void fetchActiveOpportunities().then((res) => {
      if (cancelled) return;
      setAllOpportunities(res.opportunities);
      setError(res.source === 'error' ? res.error : null);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const locationOptions = useMemo(
    () => extractActiveLocations(allOpportunities),
    [allOpportunities],
  );

  const filteredOpportunities = useMemo(() => {
    const filtered = filterActiveOpportunities(allOpportunities, filters);
    return sortActiveOpportunities(filtered, sortBy);
  }, [allOpportunities, filters, sortBy]);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_ACTIVE_FILTERS);
    setSortBy('closing_soonest');
  }, []);

  const reload = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  return {
    allOpportunities,
    filteredOpportunities,
    locationOptions,
    loading,
    error,
    filters,
    sortBy,
    setFilters,
    setSortBy,
    resetFilters,
    reload,
  };
}
