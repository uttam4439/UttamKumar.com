export interface NormalizedLocation {
  raw: string;
  city?: string;
  state?: string;
  country?: string;
  isRemote: boolean;
  isGlobal: boolean;
}

export interface LocationHierarchyOptions {
  countries: string[];
  statesByCountry: Record<string, string[]>;
  allStates: string[];
  cities: string[];
}

const COUNTRY_ALIASES: Record<string, string> = {
  in: 'India',
  ind: 'India',
  india: 'India',
  bharat: 'India',
  us: 'United States',
  usa: 'United States',
  'u.s.': 'United States',
  'u.s.a.': 'United States',
  'united states': 'United States',
  'united states of america': 'United States',
  america: 'United States',
  uk: 'United Kingdom',
  'u.k.': 'United Kingdom',
  gb: 'United Kingdom',
  gbr: 'United Kingdom',
  'great britain': 'United Kingdom',
  england: 'United Kingdom',
  'united kingdom': 'United Kingdom',
  ca: 'Canada',
  can: 'Canada',
  canada: 'Canada',
  de: 'Germany',
  deu: 'Germany',
  germany: 'Germany',
  deutschland: 'Germany',
  au: 'Australia',
  aus: 'Australia',
  australia: 'Australia',
  sg: 'Singapore',
  sgp: 'Singapore',
  singapore: 'Singapore',
  ae: 'United Arab Emirates',
  uae: 'United Arab Emirates',
  'united arab emirates': 'United Arab Emirates',
  global: 'Global',
  worldwide: 'Global',
  international: 'Global',
};

const STATE_ALIASES: Record<string, { state: string; country?: string }> = {
  // India States & UTs
  karnataka: { state: 'Karnataka', country: 'India' },
  ka: { state: 'Karnataka', country: 'India' },
  telangana: { state: 'Telangana', country: 'India' },
  ts: { state: 'Telangana', country: 'India' },
  tg: { state: 'Telangana', country: 'India' },
  maharashtra: { state: 'Maharashtra', country: 'India' },
  maharastra: { state: 'Maharashtra', country: 'India' },
  mh: { state: 'Maharashtra', country: 'India' },
  'tamil nadu': { state: 'Tamil Nadu', country: 'India' },
  tamilnadu: { state: 'Tamil Nadu', country: 'India' },
  tn: { state: 'Tamil Nadu', country: 'India' },
  haryana: { state: 'Haryana', country: 'India' },
  hr: { state: 'Haryana', country: 'India' },
  'uttar pradesh': { state: 'Uttar Pradesh', country: 'India' },
  uttarpradesh: { state: 'Uttar Pradesh', country: 'India' },
  up: { state: 'Uttar Pradesh', country: 'India' },
  delhi: { state: 'Delhi', country: 'India' },
  'new delhi': { state: 'Delhi', country: 'India' },
  'delhi ncr': { state: 'Delhi', country: 'India' },
  'nct of delhi': { state: 'Delhi', country: 'India' },
  ncr: { state: 'Delhi', country: 'India' },
  dl: { state: 'Delhi', country: 'India' },
  gujarat: { state: 'Gujarat', country: 'India' },
  gj: { state: 'Gujarat', country: 'India' },
  'west bengal': { state: 'West Bengal', country: 'India' },
  westbengal: { state: 'West Bengal', country: 'India' },
  wb: { state: 'West Bengal', country: 'India' },
  rajasthan: { state: 'Rajasthan', country: 'India' },
  rj: { state: 'Rajasthan', country: 'India' },
  kerala: { state: 'Kerala', country: 'India' },
  kl: { state: 'Kerala', country: 'India' },
  odisha: { state: 'Odisha', country: 'India' },
  orissa: { state: 'Odisha', country: 'India' },
  'madhya pradesh': { state: 'Madhya Pradesh', country: 'India' },
  mp: { state: 'Madhya Pradesh', country: 'India' },
  punjab: { state: 'Punjab', country: 'India' },
  pb: { state: 'Punjab', country: 'India' },
  'andhra pradesh': { state: 'Andhra Pradesh', country: 'India' },
  ap: { state: 'Andhra Pradesh', country: 'India' },
  bihar: { state: 'Bihar', country: 'India' },
  assam: { state: 'Assam', country: 'India' },
  goa: { state: 'Goa', country: 'India' },
  chandigarh: { state: 'Chandigarh', country: 'India' },

  // US States
  california: { state: 'California', country: 'United States' },
  ca: { state: 'California', country: 'United States' },
  'new york': { state: 'New York', country: 'United States' },
  ny: { state: 'New York', country: 'United States' },
  texas: { state: 'Texas', country: 'United States' },
  tx: { state: 'Texas', country: 'United States' },
  washington: { state: 'Washington', country: 'United States' },
  wa: { state: 'Washington', country: 'United States' },
  massachusetts: { state: 'Massachusetts', country: 'United States' },
  ma: { state: 'Massachusetts', country: 'United States' },

  // UK Regions
  london: { state: 'London', country: 'United Kingdom' },

  // Canada Provinces
  ontario: { state: 'Ontario', country: 'Canada' },
  on: { state: 'Ontario', country: 'Canada' },
  'british columbia': { state: 'British Columbia', country: 'Canada' },
  bc: { state: 'British Columbia', country: 'Canada' },
};

const CITY_METADATA: Record<string, { city: string; state: string; country: string }> = {
  // India
  bengaluru: { city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  bangalore: { city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  blr: { city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  mysuru: { city: 'Mysuru', state: 'Karnataka', country: 'India' },
  mysore: { city: 'Mysuru', state: 'Karnataka', country: 'India' },
  mangaluru: { city: 'Mangaluru', state: 'Karnataka', country: 'India' },
  mangalore: { city: 'Mangaluru', state: 'Karnataka', country: 'India' },

  hyderabad: { city: 'Hyderabad', state: 'Telangana', country: 'India' },
  hyd: { city: 'Hyderabad', state: 'Telangana', country: 'India' },
  secunderabad: { city: 'Secunderabad', state: 'Telangana', country: 'India' },
  warangal: { city: 'Warangal', state: 'Telangana', country: 'India' },

  mumbai: { city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  bombay: { city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  'navi mumbai': { city: 'Navi Mumbai', state: 'Maharashtra', country: 'India' },
  thane: { city: 'Thane', state: 'Maharashtra', country: 'India' },
  pune: { city: 'Pune', state: 'Maharashtra', country: 'India' },
  poona: { city: 'Pune', state: 'Maharashtra', country: 'India' },
  nagpur: { city: 'Nagpur', state: 'Maharashtra', country: 'India' },
  nashik: { city: 'Nashik', state: 'Maharashtra', country: 'India' },

  chennai: { city: 'Chennai', state: 'Tamil Nadu', country: 'India' },
  madras: { city: 'Chennai', state: 'Tamil Nadu', country: 'India' },
  coimbatore: { city: 'Coimbatore', state: 'Tamil Nadu', country: 'India' },
  salem: { city: 'Salem', state: 'Tamil Nadu', country: 'India' },
  tenkasi: { city: 'Tenkasi', state: 'Tamil Nadu', country: 'India' },
  madurai: { city: 'Madurai', state: 'Tamil Nadu', country: 'India' },
  trichy: { city: 'Tiruchirappalli', state: 'Tamil Nadu', country: 'India' },

  gurugram: { city: 'Gurugram', state: 'Haryana', country: 'India' },
  gurgaon: { city: 'Gurugram', state: 'Haryana', country: 'India' },
  faridabad: { city: 'Faridabad', state: 'Haryana', country: 'India' },

  noida: { city: 'Noida', state: 'Uttar Pradesh', country: 'India' },
  'greater noida': { city: 'Greater Noida', state: 'Uttar Pradesh', country: 'India' },
  ghaziabad: { city: 'Ghaziabad', state: 'Uttar Pradesh', country: 'India' },
  lucknow: { city: 'Lucknow', state: 'Uttar Pradesh', country: 'India' },
  kanpur: { city: 'Kanpur', state: 'Uttar Pradesh', country: 'India' },

  'new delhi': { city: 'New Delhi', state: 'Delhi', country: 'India' },
  'delhi ncr': { city: 'Delhi NCR', state: 'Delhi', country: 'India' },
  delhi: { city: 'New Delhi', state: 'Delhi', country: 'India' },

  ahmedabad: { city: 'Ahmedabad', state: 'Gujarat', country: 'India' },
  vadodara: { city: 'Vadodara', state: 'Gujarat', country: 'India' },
  baroda: { city: 'Vadodara', state: 'Gujarat', country: 'India' },
  surat: { city: 'Surat', state: 'Gujarat', country: 'India' },
  gandhinagar: { city: 'Gandhinagar', state: 'Gujarat', country: 'India' },
  rajkot: { city: 'Rajkot', state: 'Gujarat', country: 'India' },

  kolkata: { city: 'Kolkata', state: 'West Bengal', country: 'India' },
  calcutta: { city: 'Kolkata', state: 'West Bengal', country: 'India' },

  jaipur: { city: 'Jaipur', state: 'Rajasthan', country: 'India' },
  udaipur: { city: 'Udaipur', state: 'Rajasthan', country: 'India' },
  kochi: { city: 'Kochi', state: 'Kerala', country: 'India' },
  cochin: { city: 'Kochi', state: 'Kerala', country: 'India' },
  thiruvananthapuram: { city: 'Thiruvananthapuram', state: 'Kerala', country: 'India' },
  trivandrum: { city: 'Thiruvananthapuram', state: 'Kerala', country: 'India' },
  bhubaneswar: { city: 'Bhubaneswar', state: 'Odisha', country: 'India' },
  indore: { city: 'Indore', state: 'Madhya Pradesh', country: 'India' },
  bhopal: { city: 'Bhopal', state: 'Madhya Pradesh', country: 'India' },
  chandigarh: { city: 'Chandigarh', state: 'Chandigarh', country: 'India' },
  visakhapatnam: { city: 'Visakhapatnam', state: 'Andhra Pradesh', country: 'India' },
  vizag: { city: 'Visakhapatnam', state: 'Andhra Pradesh', country: 'India' },
  mohali: { city: 'Mohali', state: 'Punjab', country: 'India' },
  guwahati: { city: 'Guwahati', state: 'Assam', country: 'India' },
  panaji: { city: 'Panaji', state: 'Goa', country: 'India' },

  // International hubs
  'san francisco': { city: 'San Francisco', state: 'California', country: 'United States' },
  sf: { city: 'San Francisco', state: 'California', country: 'United States' },
  'mountain view': { city: 'Mountain View', state: 'California', country: 'United States' },
  cupertino: { city: 'Cupertino', state: 'California', country: 'United States' },
  'palo alto': { city: 'Palo Alto', state: 'California', country: 'United States' },
  seattle: { city: 'Seattle', state: 'Washington', country: 'United States' },
  redmond: { city: 'Redmond', state: 'Washington', country: 'United States' },
  austin: { city: 'Austin', state: 'Texas', country: 'United States' },
  boston: { city: 'Boston', state: 'Massachusetts', country: 'United States' },
  london: { city: 'London', state: 'London', country: 'United Kingdom' },
  toronto: { city: 'Toronto', state: 'Ontario', country: 'Canada' },
  vancouver: { city: 'Vancouver', state: 'British Columbia', country: 'Canada' },
  berlin: { city: 'Berlin', state: 'Berlin', country: 'Germany' },
  dubai: { city: 'Dubai', state: 'Dubai', country: 'United Arab Emirates' },
};

function cleanToken(token: string): string {
  return token.trim().replace(/\s+/g, ' ');
}

function toTitleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Normalizes a country string using alias mapping and canonical formatting.
 */
export function normalizeCountryName(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const cleaned = cleanToken(raw).toLowerCase();
  if (!cleaned || cleaned === 'all' || cleaned === 'n/a' || cleaned === 'none' || cleaned === 'null') {
    return undefined;
  }
  return COUNTRY_ALIASES[cleaned] ?? toTitleCase(cleaned);
}

/**
 * Normalizes a state/region string using alias mapping and optional country disambiguation.
 */
export function normalizeStateName(raw?: string | null, knownCountry?: string): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const cleaned = cleanToken(raw).toLowerCase();
  if (!cleaned || cleaned === 'all' || cleaned === 'n/a' || cleaned === 'none' || cleaned === 'null') {
    return undefined;
  }

  // Disambiguate 'ca' between Canada (country) and California (US state)
  if (cleaned === 'ca' && knownCountry === 'United States') {
    return 'California';
  }

  const aliasMatch = STATE_ALIASES[cleaned];
  if (aliasMatch) {
    if (!knownCountry || !aliasMatch.country || aliasMatch.country === knownCountry) {
      return aliasMatch.state;
    }
  }

  const cityMeta = CITY_METADATA[cleaned];
  if (cityMeta && (!knownCountry || cityMeta.country === knownCountry)) {
    return cityMeta.state;
  }

  return toTitleCase(cleaned);
}

/**
 * Parses a raw location string (e.g., "Bengaluru, India", "San Francisco, CA, USA", "Remote", "Global")
 * into a structured NormalizedLocation object. Handles missing, null, or malformed values gracefully.
 */
export function parseLocation(rawLocation?: string | null): NormalizedLocation {
  if (!rawLocation || typeof rawLocation !== 'string') {
    return { raw: '', isRemote: false, isGlobal: false };
  }

  const trimmed = cleanToken(rawLocation);
  if (!trimmed) {
    return { raw: '', isRemote: false, isGlobal: false };
  }

  const lower = trimmed.toLowerCase();

  // Remote handling
  if (lower === 'remote' || lower === 'work from home' || lower === 'wfh' || lower === 'anywhere') {
    return { raw: trimmed, isRemote: true, isGlobal: false };
  }

  // Global handling
  if (lower === 'global' || lower === 'worldwide' || lower === 'international') {
    return { raw: trimmed, country: 'Global', isRemote: false, isGlobal: true };
  }

  // Handle combined patterns like "Remote, India" or "Remote - India"
  let isRemote = false;
  let working = trimmed;
  if (/^remote[\s,\-/|]+/i.test(working)) {
    isRemote = true;
    working = working.replace(/^remote[\s,\-/|]+/i, '').trim();
  } else if (/[\s,\-/|]+remote$/i.test(working)) {
    isRemote = true;
    working = working.replace(/[\s,\-/|]+remote$/i, '').trim();
  }

  const parts = working
    .split(',')
    .map(cleanToken)
    .filter(Boolean);

  if (parts.length === 0) {
    return { raw: trimmed, isRemote, isGlobal: false };
  }

  if (parts.length === 1) {
    const token = parts[0].toLowerCase();
    const countryAlias = COUNTRY_ALIASES[token];
    if (countryAlias) {
      return {
        raw: trimmed,
        country: countryAlias,
        isRemote,
        isGlobal: countryAlias === 'Global',
      };
    }

    const cityMeta = CITY_METADATA[token];
    if (cityMeta) {
      return {
        raw: trimmed,
        city: cityMeta.city,
        state: cityMeta.state,
        country: cityMeta.country,
        isRemote,
        isGlobal: false,
      };
    }

    const stateMeta = STATE_ALIASES[token];
    if (stateMeta) {
      return {
        raw: trimmed,
        state: stateMeta.state,
        country: stateMeta.country,
        isRemote,
        isGlobal: false,
      };
    }

    return {
      raw: trimmed,
      city: toTitleCase(parts[0]),
      isRemote,
      isGlobal: false,
    };
  }

  if (parts.length === 2) {
    const first = parts[0].toLowerCase();
    const second = parts[1].toLowerCase();

    const maybeCountry = COUNTRY_ALIASES[second] ?? (CITY_METADATA[first] ? normalizeCountryName(parts[1]) : undefined);
    const secondState = STATE_ALIASES[second];

    // Pattern: "City, Country" (e.g., "Bengaluru, India")
    if (maybeCountry && !secondState) {
      const cityMeta = CITY_METADATA[first];
      if (cityMeta && (cityMeta.country === maybeCountry || !COUNTRY_ALIASES[second])) {
        return {
          raw: trimmed,
          city: cityMeta.city,
          state: cityMeta.state,
          country: maybeCountry,
          isRemote,
          isGlobal: maybeCountry === 'Global',
        };
      }

      const firstState = STATE_ALIASES[first];
      if (firstState) {
        return {
          raw: trimmed,
          state: firstState.state,
          country: maybeCountry,
          isRemote,
          isGlobal: maybeCountry === 'Global',
        };
      }

      return {
        raw: trimmed,
        city: toTitleCase(parts[0]),
        country: maybeCountry,
        isRemote,
        isGlobal: maybeCountry === 'Global',
      };
    }

    // Pattern: "City, State" (e.g., "San Francisco, CA" or "Bengaluru, Karnataka")
    if (secondState) {
      const cityMeta = CITY_METADATA[first];
      return {
        raw: trimmed,
        city: cityMeta ? cityMeta.city : toTitleCase(parts[0]),
        state: secondState.state,
        country: secondState.country ?? cityMeta?.country,
        isRemote,
        isGlobal: false,
      };
    }

    // Pattern: "State, Country" or unknown "Part1, Part2"
    const countryFallback = normalizeCountryName(parts[1]);
    const cityMeta = CITY_METADATA[first];
    if (cityMeta) {
      return {
        raw: trimmed,
        city: cityMeta.city,
        state: cityMeta.state,
        country: countryFallback ?? cityMeta.country,
        isRemote,
        isGlobal: countryFallback === 'Global',
      };
    }

    return {
      raw: trimmed,
      city: toTitleCase(parts[0]),
      country: countryFallback,
      isRemote,
      isGlobal: countryFallback === 'Global',
    };
  }

  // 3+ parts: "City, State, Country"
  const cityToken = parts[0].toLowerCase();
  const stateToken = parts[1].toLowerCase();
  const countryToken = parts[parts.length - 1];

  const country = normalizeCountryName(countryToken);
  const cityMeta = CITY_METADATA[cityToken];
  const state = normalizeStateName(stateToken, country) ?? cityMeta?.state;
  const city = cityMeta?.city ?? toTitleCase(parts[0]);

  return {
    raw: trimmed,
    city,
    state,
    country: country ?? cityMeta?.country,
    isRemote,
    isGlobal: country === 'Global',
  };
}

/**
 * Parses an array of raw location strings cleanly, handling null/undefined/empty values.
 */
export function parseLocationList(rawLocations?: (string | null | undefined)[] | string | null): NormalizedLocation[] {
  if (!rawLocations) return [];
  const list = Array.isArray(rawLocations) ? rawLocations : [rawLocations];
  return list
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map(parseLocation)
    .filter((loc) => Boolean(loc.raw));
}

/**
 * Extracts deduplicated, sorted countries, states-by-country, all states, and cities
 * from any collection of entities with locations.
 */
export function extractLocationHierarchy(
  records: Array<{ locations?: (string | null | undefined)[] | null; location?: string | null }>
): LocationHierarchyOptions {
  const countrySet = new Set<string>();
  const statesByCountryMap = new Map<string, Set<string>>();
  const allStateSet = new Set<string>();
  const citySet = new Set<string>();

  for (const record of records) {
    if (!record) continue;
    const rawInputs: (string | null | undefined)[] = [];
    if (Array.isArray(record.locations)) {
      rawInputs.push(...record.locations);
    }
    if (typeof record.location === 'string') {
      rawInputs.push(record.location);
    }

    const parsed = parseLocationList(rawInputs);
    for (const loc of parsed) {
      if (loc.country) {
        countrySet.add(loc.country);
        if (!statesByCountryMap.has(loc.country)) {
          statesByCountryMap.set(loc.country, new Set<string>());
        }
        if (loc.state) {
          statesByCountryMap.get(loc.country)!.add(loc.state);
        }
      }
      if (loc.state) {
        allStateSet.add(loc.state);
      }
      if (loc.city) {
        citySet.add(loc.city);
      }
    }
  }

  const countries = Array.from(countrySet).sort((a, b) => {
    // Keep 'Global' after physical countries for clearer alphabetical browsing
    if (a === 'Global' && b !== 'Global') return 1;
    if (b === 'Global' && a !== 'Global') return -1;
    return a.localeCompare(b);
  });

  const statesByCountry: Record<string, string[]> = {};
  for (const [country, states] of statesByCountryMap.entries()) {
    statesByCountry[country] = Array.from(states).sort((a, b) => a.localeCompare(b));
  }

  return {
    countries,
    statesByCountry,
    allStates: Array.from(allStateSet).sort((a, b) => a.localeCompare(b)),
    cities: Array.from(citySet).sort((a, b) => a.localeCompare(b)),
  };
}

/**
 * Returns the valid state options for the currently selected country.
 */
export function getAvailableStatesForCountry(
  hierarchy: LocationHierarchyOptions,
  selectedCountry?: string | null
): string[] {
  const normCountry = normalizeCountryName(selectedCountry);
  if (!normCountry) {
    return hierarchy.allStates;
  }
  return hierarchy.statesByCountry[normCountry] ?? [];
}

/**
 * Checks whether a given state belongs to the selected country based on dataset hierarchy or known aliases.
 */
export function isStateCompatibleWithCountry(
  hierarchy: LocationHierarchyOptions,
  selectedCountry?: string | null,
  selectedState?: string | null
): boolean {
  if (!selectedState || selectedState === 'All') return true;
  const normState = normalizeStateName(selectedState);
  if (!normState) return false;

  if (!selectedCountry || selectedCountry === 'All') {
    return hierarchy.allStates.includes(normState);
  }

  const available = getAvailableStatesForCountry(hierarchy, selectedCountry);
  return available.includes(normState);
}

/**
 * Resolves a country change cleanly: returns the normalized next country and automatically resets
 * `state` to `'All'` when it is incompatible with the new country.
 */
export function resolveCountryStateChange(
  currentState: string,
  nextCountry: string,
  hierarchy: LocationHierarchyOptions
): { country: string; state: string } {
  const normalizedCountry =
    !nextCountry || nextCountry === 'All'
      ? 'All'
      : normalizeCountryName(nextCountry) ?? nextCountry;

  if (normalizedCountry === 'All') {
    return {
      country: 'All',
      state: currentState && currentState !== 'All'
        ? normalizeStateName(currentState) ?? 'All'
        : 'All',
    };
  }

  const compatible = isStateCompatibleWithCountry(hierarchy, normalizedCountry, currentState);
  return {
    country: normalizedCountry,
    state: compatible ? normalizeStateName(currentState, normalizedCountry) ?? 'All' : 'All',
  };
}

/**
 * Matches a record's raw locations + workModes against Country, State, and legacy Region/Location filters.
 */
export function matchesNormalizedLocation(
  rawLocations: (string | null | undefined)[] | string | null | undefined,
  workModes: string[] | string | undefined,
  filters: {
    country?: string;
    state?: string;
    location?: string;
  }
): boolean {
  const selectedCountry =
    filters.country && filters.country !== 'All'
      ? normalizeCountryName(filters.country) ?? filters.country.trim()
      : undefined;
  const selectedState =
    filters.state && filters.state !== 'All'
      ? normalizeStateName(filters.state, selectedCountry) ?? filters.state.trim()
      : undefined;
  const legacyLocation =
    filters.location && filters.location !== 'All' ? filters.location.trim() : undefined;

  if (!selectedCountry && !selectedState && !legacyLocation) {
    return true;
  }

  const parsedLocations = parseLocationList(rawLocations);
  const modes = Array.isArray(workModes) ? workModes : workModes ? [workModes] : [];

  // Empty/missing locations cannot satisfy a non-'All' geographic filter unless it's 'Remote' via workMode
  if (parsedLocations.length === 0) {
    if (legacyLocation?.toLowerCase() === 'remote') {
      return modes.some((m) => m.toLowerCase() === 'remote');
    }
    return false;
  }

  // When both Country and State are selected, ensure the SAME location entry satisfies BOTH
  // (or the record matches Country + State accurately without false cross-matching).
  if (selectedCountry || selectedState) {
    const matchesCountryAndState = parsedLocations.some((loc) => {
      const countryOk = !selectedCountry || loc.country?.toLowerCase() === selectedCountry.toLowerCase();
      const stateOk = !selectedState || loc.state?.toLowerCase() === selectedState.toLowerCase();
      return countryOk && stateOk;
    });
    if (!matchesCountryAndState) return false;
  }

  // Backward-compatible legacy `location` parameter matching (e.g. "Remote", "India", "Bengaluru")
  if (legacyLocation) {
    const legacyLower = legacyLocation.toLowerCase();
    if (legacyLower === 'remote') {
      return (
        parsedLocations.some((loc) => loc.isRemote) ||
        modes.some((m) => m.toLowerCase() === 'remote')
      );
    }

    const parsedTarget = parseLocation(legacyLocation);
    return parsedLocations.some((loc) => {
      if (parsedTarget.city && loc.city) {
        return loc.city.toLowerCase() === parsedTarget.city.toLowerCase();
      }
      if (parsedTarget.state && loc.state) {
        return loc.state.toLowerCase() === parsedTarget.state.toLowerCase();
      }
      if (parsedTarget.country && loc.country) {
        return loc.country.toLowerCase() === parsedTarget.country.toLowerCase();
      }
      return loc.raw.toLowerCase() === legacyLower;
    });
  }

  return true;
}
