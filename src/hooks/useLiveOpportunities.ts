import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  LiveOpportunity,
  LiveOpportunityFilters,
  LiveSortOption,
} from '../types/liveOpportunity';
import { fetchLiveOpportunities } from '../services/liveOpportunitiesService';
import {
  DEFAULT_LIVE_FILTERS,
  extractUniqueLocationFacets,
  filterLiveOpportunities,
  sortLiveOpportunities,
} from '../utils/liveOpportunityEngine';

export interface UseLiveOpportunitiesResult {
  allOpportunities: LiveOpportunity[];
  filteredOpportunities: LiveOpportunity[];
  locationOptions: string[];
  loading: boolean;
  error: string | null;
  dataSource: 'supabase' | 'fallback';
  liveTableCount: number;
  filters: LiveOpportunityFilters;
  sortBy: LiveSortOption;
  setFilters: React.Dispatch<React.SetStateAction<LiveOpportunityFilters>>;
  setSortBy: React.Dispatch<React.SetStateAction<LiveSortOption>>;
  resetFilters: () => void;
  reload: () => void;
}

/**
 * ViewModel hook coordinating live Supabase opportunity retrieval, responsive filtering,
 * and predictable sorting cleanly outside presentation components.
 */
export function useLiveOpportunities(
  initialFilters: Partial<LiveOpportunityFilters> = {},
): UseLiveOpportunitiesResult {
  const [allOpportunities, setAllOpportunities] = useState<LiveOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dataSource, setDataSource] = useState<'supabase' | 'fallback'>('supabase');
  const [liveTableCount, setLiveTableCount] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);

  const [filters, setFilters] = useState<LiveOpportunityFilters>({
    ...DEFAULT_LIVE_FILTERS,
    ...initialFilters,
  });
  const [sortBy, setSortBy] = useState<LiveSortOption>('active_priority');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void fetchLiveOpportunities().then((res) => {
      if (cancelled) return;
      setAllOpportunities(res.opportunities);
      setDataSource(res.source);
      setLiveTableCount(res.liveTableCount);
      setError(res.source === 'fallback' ? res.error : null);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const locationOptions = useMemo(
    () => extractUniqueLocationFacets(allOpportunities),
    [allOpportunities],
  );

  const filteredOpportunities = useMemo(() => {
    const filtered = filterLiveOpportunities(allOpportunities, filters);
    return sortLiveOpportunities(filtered, sortBy);
  }, [allOpportunities, filters, sortBy]);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_LIVE_FILTERS);
    setSortBy('active_priority');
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
    dataSource,
    liveTableCount,
    filters,
    sortBy,
    setFilters,
    setSortBy,
    resetFilters,
    reload,
  };
}
