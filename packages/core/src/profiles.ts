export interface EngineProfile {
  id: 'quick' | 'standard' | 'deep' | 'max';
  name: string;
  depth: number;        // server analysis depth target
  multipv: number;      // 1..5
  hashMb: number;       // UCI Hash
  threads: number;      // UCI Threads
  movetimeMs: number;   // live-play / drill movetime
}

export const ENGINE_PROFILES: Record<EngineProfile['id'], EngineProfile> = {
  quick:    { id: 'quick',    name: 'Quick',    depth: 12, multipv: 1, hashMb: 16,  threads: 1, movetimeMs: 100 },
  standard: { id: 'standard', name: 'Standard', depth: 16, multipv: 2, hashMb: 32,  threads: 2, movetimeMs: 250 },
  deep:     { id: 'deep',     name: 'Deep',     depth: 20, multipv: 3, hashMb: 64,  threads: 4, movetimeMs: 500 },
  max:      { id: 'max',      name: 'Max',      depth: 24, multipv: 5, hashMb: 128, threads: 4, movetimeMs: 1000 },
};

export const DEFAULT_ANALYSIS_PROFILE: EngineProfile['id'] = 'standard';

/**
 * Clamps profile values to safe ranges.
 * Used for custom profile overrides from localStorage.
 */
export function clampProfile(profile: Partial<EngineProfile>): EngineProfile {
  const clamped: EngineProfile = {
    id: (profile.id as EngineProfile['id']) ?? DEFAULT_ANALYSIS_PROFILE,
    name: profile.name ?? ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].name,
    depth: Math.min(Math.max(profile.depth ?? ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].depth, 1), 30),
    multipv: Math.min(Math.max(profile.multipv ?? ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].multipv, 1), 5),
    hashMb: Math.min(Math.max(profile.hashMb ?? ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].hashMb, 1), 1024),
    threads: Math.min(Math.max(profile.threads ?? ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].threads, 1), 4),
    movetimeMs: Math.min(Math.max(profile.movetimeMs ?? ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].movetimeMs, 50), 10000),
  };
  return clamped;
}