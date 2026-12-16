/**
 * Centralized release toggles for Opportunity Finder.
 *
 * AI-powered Hybrid Search is disabled in public production UI while keeping all
 * search services, edge-function clients, and components intact for future rollout.
 * Set `VITE_ENABLE_AI_SEARCH=true` in the environment to re-enable it.
 */
export const FEATURE_FLAGS = {
  AI_SEARCH: import.meta.env.VITE_ENABLE_AI_SEARCH === 'true',
  CAREER_GUARD_BETA: true,
} as const;
