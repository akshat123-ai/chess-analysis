import { describe, it, expect } from 'vitest';
import { ENGINE_PROFILES, clampProfile, DEFAULT_ANALYSIS_PROFILE } from '../src/profiles';

describe('Engine Profiles', () => {
  describe('ENGINE_PROFILES', () => {
    it('has 4 presets: quick, standard, deep, max', () => {
      expect(Object.keys(ENGINE_PROFILES)).toEqual(['quick', 'standard', 'deep', 'max']);
    });

    it('quick profile has correct values', () => {
      expect(ENGINE_PROFILES.quick).toEqual({
        id: 'quick',
        name: 'Quick',
        depth: 12,
        multipv: 1,
        hashMb: 16,
        threads: 1,
        movetimeMs: 100,
      });
    });

    it('standard profile has correct values', () => {
      expect(ENGINE_PROFILES.standard).toEqual({
        id: 'standard',
        name: 'Standard',
        depth: 16,
        multipv: 2,
        hashMb: 32,
        threads: 2,
        movetimeMs: 250,
      });
    });

    it('deep profile has correct values', () => {
      expect(ENGINE_PROFILES.deep).toEqual({
        id: 'deep',
        name: 'Deep',
        depth: 20,
        multipv: 3,
        hashMb: 64,
        threads: 4,
        movetimeMs: 500,
      });
    });

    it('max profile has correct values', () => {
      expect(ENGINE_PROFILES.max).toEqual({
        id: 'max',
        name: 'Max',
        depth: 24,
        multipv: 5,
        hashMb: 128,
        threads: 4,
        movetimeMs: 1000,
      });
    });

    it('each profile has valid multipv range 1..5', () => {
      for (const profile of Object.values(ENGINE_PROFILES)) {
        expect(profile.multipv).toBeGreaterThanOrEqual(1);
        expect(profile.multipv).toBeLessThanOrEqual(5);
      }
    });

    it('each profile has valid threads range 1..4', () => {
      for (const profile of Object.values(ENGINE_PROFILES)) {
        expect(profile.threads).toBeGreaterThanOrEqual(1);
        expect(profile.threads).toBeLessThanOrEqual(4);
      }
    });

    it('each profile has valid depth range 1..30', () => {
      for (const profile of Object.values(ENGINE_PROFILES)) {
        expect(profile.depth).toBeGreaterThanOrEqual(1);
        expect(profile.depth).toBeLessThanOrEqual(30);
      }
    });

    it('each profile has valid hashMb range 1..1024', () => {
      for (const profile of Object.values(ENGINE_PROFILES)) {
        expect(profile.hashMb).toBeGreaterThanOrEqual(1);
        expect(profile.hashMb).toBeLessThanOrEqual(1024);
      }
    });

    it('each profile has valid movetimeMs range 50..10000', () => {
      for (const profile of Object.values(ENGINE_PROFILES)) {
        expect(profile.movetimeMs).toBeGreaterThanOrEqual(50);
        expect(profile.movetimeMs).toBeLessThanOrEqual(10000);
      }
    });
  });

  describe('clampProfile', () => {
    it('returns default profile when given empty object', () => {
      const result = clampProfile({});
      expect(result.id).toBe(DEFAULT_ANALYSIS_PROFILE);
      expect(result.name).toBe(ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].name);
      expect(result.depth).toBe(ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].depth);
      expect(result.multipv).toBe(ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].multipv);
      expect(result.hashMb).toBe(ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].hashMb);
      expect(result.threads).toBe(ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].threads);
      expect(result.movetimeMs).toBe(ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].movetimeMs);
    });

    it('clamps depth to 1..30', () => {
      expect(clampProfile({ depth: 0 }).depth).toBe(1);
      expect(clampProfile({ depth: 31 }).depth).toBe(30);
      expect(clampProfile({ depth: 15 }).depth).toBe(15);
    });

    it('clamps multipv to 1..5', () => {
      expect(clampProfile({ multipv: 0 }).multipv).toBe(1);
      expect(clampProfile({ multipv: 6 }).multipv).toBe(5);
      expect(clampProfile({ multipv: 3 }).multipv).toBe(3);
    });

    it('clamps hashMb to 1..1024', () => {
      expect(clampProfile({ hashMb: 0 }).hashMb).toBe(1);
      expect(clampProfile({ hashMb: 2048 }).hashMb).toBe(1024);
      expect(clampProfile({ hashMb: 256 }).hashMb).toBe(256);
    });

    it('clamps threads to 1..4', () => {
      expect(clampProfile({ threads: 0 }).threads).toBe(1);
      expect(clampProfile({ threads: 5 }).threads).toBe(4);
      expect(clampProfile({ threads: 2 }).threads).toBe(2);
    });

    it('clamps movetimeMs to 50..10000', () => {
      expect(clampProfile({ movetimeMs: 0 }).movetimeMs).toBe(50);
      expect(clampProfile({ movetimeMs: 20000 }).movetimeMs).toBe(10000);
      expect(clampProfile({ movetimeMs: 500 }).movetimeMs).toBe(500);
    });

    it('uses default profile values when partial profile provided', () => {
      const result = clampProfile({ depth: 10, multipv: 2 });
      expect(result.depth).toBe(10);
      expect(result.multipv).toBe(2);
      expect(result.hashMb).toBe(ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].hashMb);
      expect(result.threads).toBe(ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].threads);
      expect(result.movetimeMs).toBe(ENGINE_PROFILES[DEFAULT_ANALYSIS_PROFILE].movetimeMs);
    });

    it('preserves custom id and name', () => {
      const result = clampProfile({ id: 'custom', name: 'Custom Profile' });
      expect(result.id).toBe('custom');
      expect(result.name).toBe('Custom Profile');
    });

    it('allows full custom profile override', () => {
      const result = clampProfile({
        id: 'custom',
        name: 'Custom',
        depth: 18,
        multipv: 4,
        hashMb: 256,
        threads: 3,
        movetimeMs: 750,
      });
      expect(result).toEqual({
        id: 'custom',
        name: 'Custom',
        depth: 18,
        multipv: 4,
        hashMb: 256,
        threads: 3,
        movetimeMs: 750,
      });
    });
  });
});