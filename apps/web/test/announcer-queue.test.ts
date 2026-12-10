import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  createAnnouncer,
  type Announcer,
  type AnnouncerOptions,
  gameResultAnnouncement,
  graphNavAnnouncement,
} from '../src/store/chessStore';
import type { TerminalState, ClaimableDraw } from '@chess/core';

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function createPoliteRegion(): HTMLDivElement {
  const el = document.createElement('div');
  el.setAttribute('aria-live', 'polite');
  el.setAttribute('aria-atomic', 'true');
  return el;
}

function createAssertiveRegion(): HTMLDivElement {
  const el = document.createElement('div');
  el.setAttribute('role', 'alert');
  el.setAttribute('aria-live', 'assertive');
  el.setAttribute('aria-atomic', 'true');
  return el;
}

function makeTestOptions(): AnnouncerOptions & { _flushAll: () => void } {
  // Batched test scheduler: collects flush callbacks and runs them all at once
  // when flushAll() is called. This mimics rAF batching multiple emits per frame.
  const pendingFlushes: (() => void)[] = [];
  return {
    schedule: (fn) => {
      pendingFlushes.push(fn);
      return pendingFlushes.length; // truthy ID
    },
    cancel: () => { /* no-op */ },
    // Test helper to run all batched flushes
    _flushAll: () => {
      while (pendingFlushes.length > 0) {
        const fns = [...pendingFlushes];
        pendingFlushes.length = 0;
        fns.forEach((f) => f());
      }
    },
  };
}

// -----------------------------------------------------------------------------
// 1. Polite queue coalescing (same eventClass keeps latest only)
// -----------------------------------------------------------------------------
test('polite queue: coalescing keeps latest per eventClass', () => {
  const polite = createPoliteRegion();
  const assertive = createAssertiveRegion();
  const opts = makeTestOptions();
  const q = createAnnouncer(opts);
  q.mount(polite, assertive);

  q.emit('engine-move', 'Stockfish: e4');
  q.emit('engine-move', 'Stockfish: e5');
  q.emit('graph-nav', 'Jumped to move 1, e4');
  q.emit('engine-move', 'Stockfish: Nf3');
  opts._flushAll();

  // Latest per class: engine-move=Nf3 (updated in place), graph-nav=e4
  // Map preserves key insertion order -> engine-move first, then graph-nav
  expect(polite.textContent).toBe('Stockfish: Nf3 Jumped to move 1, e4');
});

// -----------------------------------------------------------------------------
// 2. Assertive emission preempts pending polite tail immediately
// -----------------------------------------------------------------------------
test('assertive emission preempts polite queue and clears region', () => {
  const polite = createPoliteRegion();
  const assertive = createAssertiveRegion();
  const q = createAnnouncer(makeTestOptions());
  q.mount(polite, assertive);

  q.emit('engine-move', 'Stockfish: e4');
  q.emit('graph-nav', 'Jumped to move 1, e4');

  // Assertive game-result arrives
  q.emit('game-result', 'Checkmate, white wins', 'assertive');

  // Polite tail dropped and region cleared
  expect(polite.textContent).toBe('');
  // Assertive region received the message
  expect(assertive.textContent).toBe('Checkmate, white wins');
});

// -----------------------------------------------------------------------------
// 3. Assertive channel idempotent on identical message
// -----------------------------------------------------------------------------
test('assertive channel: idempotent on identical message', () => {
  const polite = createPoliteRegion();
  const assertive = createAssertiveRegion();
  const q = createAnnouncer(makeTestOptions());
  q.mount(polite, assertive);

  q.emit('game-result', 'Checkmate, white wins', 'assertive');
  q.emit('game-result', 'Checkmate, white wins', 'assertive');
  q.emit('game-result', 'Checkmate, white wins', 'assertive');

  expect(assertive.textContent).toBe('Checkmate, white wins');
  // Polite region still cleared
  expect(polite.textContent).toBe('');
});

// -----------------------------------------------------------------------------
// 4. gameResultAnnouncement() returns locked copies (8 strings)
// -----------------------------------------------------------------------------
test('gameResultAnnouncement: all locked D-14 copies returned correctly', () => {
  // Checkmate — winner is side NOT to move
  expect(
    gameResultAnnouncement({ terminal: 'checkmate', sideToMove: 'w' })
  ).toBe('Checkmate, black wins');
  expect(
    gameResultAnnouncement({ terminal: 'checkmate', sideToMove: 'b' })
  ).toBe('Checkmate, white wins');
  expect(
    gameResultAnnouncement({ terminal: 'checkmate', sideToMove: null })
  ).toBeNull();

  // Stalemate
  expect(
    gameResultAnnouncement({ terminal: 'stalemate' })
  ).toBe('Draw by stalemate');

  // Insufficient material
  expect(
    gameResultAnnouncement({ terminal: 'insufficient' })
  ).toBe('Draw by insufficient material');

  // Fivefold repetition
  expect(
    gameResultAnnouncement({ terminal: 'fivefold-repetition' })
  ).toBe('Draw by fivefold repetition');

  // 75-move rule -> same copy as 50-move
  expect(
    gameResultAnnouncement({ terminal: 'seventy-five-move' })
  ).toBe('Draw by fifty-move rule');

  // Claimable 50-move
  expect(
    gameResultAnnouncement({ terminal: 'none', claimableDraw: 'fifty-move' })
  ).toBe('Draw by fifty-move rule');

  // Resignation
  expect(
    gameResultAnnouncement({ terminal: 'none', resignedBy: 'w' })
  ).toBe('White resigns, black wins');
  expect(
    gameResultAnnouncement({ terminal: 'none', resignedBy: 'b' })
  ).toBe('Black resigns, white wins');

  // Unknown terminal returns null
  expect(
    gameResultAnnouncement({ terminal: 'none' as TerminalState })
  ).toBeNull();
  expect(
    gameResultAnnouncement({ terminal: 'none', claimableDraw: 'threefold' })
  ).toBeNull();
});

// -----------------------------------------------------------------------------
// 5. graphNavAnnouncement() suppression when review auto-play active
// -----------------------------------------------------------------------------
test('graphNavAnnouncement: suppressed when reviewAutoPlayActive is true', () => {
  expect(
    graphNavAnnouncement(1, 'e4', { reviewAutoPlayActive: true })
  ).toBeNull();
  expect(
    graphNavAnnouncement(5, 'Nf3', { reviewAutoPlayActive: false })
  ).toBe('Jumped to move 5, Nf3');
  expect(
    graphNavAnnouncement(10, 'O-O') // ctx omitted
  ).toBe('Jumped to move 10, O-O');
});

// -----------------------------------------------------------------------------
// 6. Test-id presence: static source check that page.tsx has both testids + aria
// -----------------------------------------------------------------------------
test('page.tsx contains both announcer testids with correct aria attributes', async () => {
  const fs = await import('fs');
  const path = await import('path');
  const pagePath = path.resolve(
    __dirname,
    '../src/app/page.tsx'
  );
  const src = fs.readFileSync(pagePath, 'utf8');

  // Polite region
  expect(src).toContain('data-testid="central-live-announcer"');
  expect(src).toContain('aria-live="polite"');
  expect(src).toContain('aria-atomic="true"');
  expect(src).toContain('className="sr-only"');

  // Assertive region
  expect(src).toContain('data-testid="game-result-announcer"');
  expect(src).toContain('role="alert"');
  expect(src).toContain('aria-live="assertive"');
  expect(src).toContain('aria-atomic="true"');
  expect(src).toContain('className="sr-only"');
});