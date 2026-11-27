/**
 * RED tests for AudioEngine (Wave 3 - Task 2)
 * These should fail initially, then pass after implementation.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { audioEngine } from '../src/features/audio/AudioEngine';

describe('AudioEngine (Task 2)', () => {
  let originalAudioContext: any;
  let mockAudioContext: any;
  let mockOscillator: any;
  let mockGain: any;

  beforeEach(() => {
    // Mock AudioContext and its methods
    mockOscillator = {
      connect: vi.fn(),
      type: 'sine',
      frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      start: vi.fn(),
      stop: vi.fn(),
    };
    mockGain = {
      connect: vi.fn(),
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    };

    mockAudioContext = {
      state: 'running',
      currentTime: 0,
      destination: {},
      createOscillator: vi.fn(() => mockOscillator),
      createGain: vi.fn(() => mockGain),
      resume: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    };

    originalAudioContext = (window as any).AudioContext;
    // Must be a function (not arrow) so `new Ctor()` returns the object from the implementation
    (window as any).AudioContext = vi.fn(function MockAudioContext() {
      return mockAudioContext;
    });
    (window as any).webkitAudioContext = (window as any).AudioContext;

    // Clear localStorage
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    (window as any).AudioContext = originalAudioContext;
    delete (window as any).webkitAudioContext;
    audioEngine['ctx'] = null;
    audioEngine['blocked'] = false;
    audioEngine['gestureResolved'] = false;
    audioEngine['muted'] = false;
    localStorage.clear();
  });

  it('creates AudioContext on first gesture', async () => {
    await audioEngine.ensureContext();
    expect((window as any).AudioContext).toHaveBeenCalledTimes(1);
    expect(audioEngine['ctx']).toBe(mockAudioContext);
  });

  it('resumes suspended AudioContext', async () => {
    mockAudioContext.state = 'suspended';
    await audioEngine.ensureContext();
    expect(mockAudioContext.resume).toHaveBeenCalled();
  });

  it('marks blocked when AudioContext creation fails', async () => {
    (window as any).AudioContext = vi.fn(function MockAudioContext() { throw new Error('Blocked'); });
    await audioEngine.ensureContext();
    expect(audioEngine.isBlocked()).toBe(true);
    expect(audioEngine['ctx']).toBeNull();
  });

  it('playSound creates oscillator with correct spec for move', async () => {
    await audioEngine.ensureContext();
    audioEngine.playSound('move');

    expect(mockAudioContext.createOscillator).toHaveBeenCalled();
    expect(mockAudioContext.createGain).toHaveBeenCalled();
    expect(mockOscillator.connect).toHaveBeenCalledWith(mockGain);
    expect(mockGain.connect).toHaveBeenCalledWith(mockAudioContext.destination);
    expect(mockOscillator.type).toBe('sine');
    expect(mockOscillator.frequency.setValueAtTime).toHaveBeenCalledWith(440, 0);
  });

  it('playSound creates oscillator with correct spec for capture', async () => {
    await audioEngine.ensureContext();
    audioEngine.playSound('capture');

    expect(mockOscillator.type).toBe('triangle');
    expect(mockOscillator.frequency.setValueAtTime).toHaveBeenCalledWith(220, 0);
  });

  it('playSound creates oscillator with correct spec for check', async () => {
    await audioEngine.ensureContext();
    audioEngine.playSound('check');

    expect(mockOscillator.type).toBe('square');
    expect(mockOscillator.frequency.setValueAtTime).toHaveBeenCalledWith(880, 0);
  });

  it('playSound creates oscillator with correct spec for win (frequency ramp)', async () => {
    await audioEngine.ensureContext();
    audioEngine.playSound('win');

    expect(mockOscillator.type).toBe('sine');
    expect(mockOscillator.frequency.setValueAtTime).toHaveBeenCalledWith(660, 0);
    expect(mockOscillator.frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(880, 0.3);
  });

  it('playSound creates oscillator with correct spec for blunder-buzz', async () => {
    await audioEngine.ensureContext();
    audioEngine.playSound('blunder-buzz');

    expect(mockOscillator.type).toBe('sawtooth');
    expect(mockOscillator.frequency.setValueAtTime).toHaveBeenCalledWith(110, 0);
  });

  it('does not play sound when muted', async () => {
    await audioEngine.ensureContext();
    audioEngine.toggleMute(); // mute
    audioEngine.playSound('move');

    expect(mockAudioContext.createOscillator).not.toHaveBeenCalled();
  });

  it('does not play sound when AudioContext not initialized', async () => {
    // Don't call ensureContext
    audioEngine.playSound('move');

    expect(mockAudioContext.createOscillator).not.toHaveBeenCalled();
  });

  it('toggleMute persists to localStorage', async () => {
    await audioEngine.ensureContext();
    audioEngine.toggleMute();
    expect(localStorage.getItem('chess.audioMuted')).toBe('true');
    audioEngine.toggleMute();
    expect(localStorage.getItem('chess.audioMuted')).toBe('false');
  });

  it('initFromStorage reads muted from localStorage', async () => {
    localStorage.setItem('chess.audioMuted', 'true');
    audioEngine.initFromStorage();
    expect(audioEngine.isMuted()).toBe(true);
  });
});