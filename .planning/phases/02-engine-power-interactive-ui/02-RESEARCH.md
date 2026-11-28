# Phase 2: Engine Power + Interactive UI - Research

**Researched:** 2026-11-26
**Domain:** Multi-threaded WASM Stockfish, Multi-PV analysis profiles, IndexedDB game-analysis persistence, Interactive UI training drills, rule-based coaching, Web Audio synthesis, and CSS animations in Next.js 16
**Confidence:** HIGH

## Summary

Phase 2 builds upon Phase 1's foundational infrastructure (`@chess/core` multi-pv, evaluation, ECO book, and cache backend) to deliver a high-performance, fully interactive chess analysis experience. The core technical pillars are:
1. **Multi-threaded WASM Stockfish**: Stockfish 19 WebAssembly compiled with pthreads (`stockfish-nnue-16.js` / `.wasm`), requiring COOP (`same-origin`) and COEP (`credentialless`) headers to enable `SharedArrayBuffer` in modern browsers while preserving cross-origin fetches/SSE to the local server (`:3001`).
2. **Analysis Profiles & Multi-PV Web Wiring**: Four user-selectable engine presets (Quick: d12/mpv1/H16/T1, Standard: d16/mpv2/H32/T2, Deep: d20/mpv3/H64/T4, Max: d24/mpv5/H128/T4) wired into web worker configuration and UI controls.
3. **IndexedDB Game-Analysis Store**: A native IndexedDB wrapper (`chess-game-analysis` database, `analyses` store) following the exact pattern of Phase 1's `cache-backend-web.ts`, storing full game analysis trees offline without external dependencies.
4. **Interactive Drills & Coach**: "Retry Mistake" interactive drill mode utilizing `chessStore.ts` play modes, coupled with a rule-based coach (`coach.ts` in `@chess/core`) providing tactical and positional feedback.
5. **Multimedia Polish**: Web Audio synthesized move/capture/check/win sounds via custom Oscillator Nodes (zero external audio assets) and CSS transform animations for smooth piece sliding and move indicators.

**Primary recommendation:** Follow the existing `@chess/core` and `cache-backend-web.ts` patterns strictly, configure Next.js headers for `credentialless` COEP to prevent SSE regressions on `:3001`, and integrate multi-threaded Stockfish via worker thread pooling with graceful single-thread fallbacks.

## User Constraints (from CONTEXT.md)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **Engine Profiles**: 4 user-selectable presets (Quick: d12/mpv1/H16/T1, Standard: d16/mpv2/H32/T2, Deep: d20/mpv3/H64/T4, Max: d24/mpv5/H128/T4).
- **WASM Threading & Headers**: Multi-threaded Stockfish WASM (`SharedArrayBuffer` via COOP `same-origin` and COEP `credentialless`). `credentialless` is chosen over `require-corp` to allow cross-origin/SSE fetch to `:3001` without breaking CORS.
- **Multi-PV & ECO Integration**: Multi-PV 1-5 selector wired from UI into WASM/Server engines; ECO classification loaded lazily to respect bundle budget.
- **IndexedDB Game Analysis Store**: Native IndexedDB wrapper (`chess-game-analysis` database, `analyses` store), following Phase 1 `cache-backend-web.ts` pattern with graceful private browsing noop fallback.
- **Annotations**: Arrows and highlights only (no text/shape markup editors).
- **Training Drills**: "Retry Mistake" drill mode allowing users to replay missed tactical opportunities from analyzed games.
- **Coach**: Rule-based coach (`coach.ts` in `@chess/core`) providing immediate post-move feedback and tactical hints.
- **Audio & Animations**: Synthesized audio via Web Audio API (oscillators, zero audio asset files) and CSS transform animations for board pieces.

### the agent's Discretion
- Exact Web Audio oscillator frequencies and envelope timing.
- CSS animation duration and cubic-bezier curves for piece movement.
- Internal UI component layout for profile selection and coach feedback popups.

### Deferred Ideas (OUT OF SCOPE)
- Cloud account synchronization of game analyses.
- Voice recognition for move entry.
- Full graphical board editor tool.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| R5 | Multi-threaded WASM Stockfish & Profiles | COOP/COEP headers, worker thread configuration, allowlist UCI parameters |
| R6 | Multi-PV & ECO Web Wiring | Multi-PV selector component state, lazy ECO book loading |
| R7 | IndexedDB Game Analysis Store | `chess-game-analysis` database schema, async storage operations, cache pattern |
| R8 | Interactive Drills & Coach (`coach.ts`) | `chessStore` play mode state machine, rule-based evaluation feedback |
| R9 | Web Audio Synthesis & CSS Animations | Oscillator frequency design, CSS transform classes, transition timing |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Multi-threaded WASM Engine | Browser / Client | Web Worker | Runs Stockfish in background web worker threads using `SharedArrayBuffer` |
| Security / COOP & COEP Headers | Next.js Server (`apps/web`) | N/A | Next.js headers config in `next.config.ts` enables browser `SharedArrayBuffer` |
| Game Analysis Persistence | Browser / Client | IndexedDB | Local offline storage for game trees and analysis results without server roundtrips |
| Retry Mistake Drill Logic | Browser State (`chessStore`) | `@chess/core` | Manages drill interaction state, move validation, and score tracking |
| Rule-Based Coach | `@chess/core` | Browser UI | Pure logic in core evaluates positions and generates advice strings |
| Audio & Animations | Browser / Client | CSS / Web Audio API | Zero-asset synthesized sound effects and GPU-accelerated CSS transforms |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Stockfish WASM / JS | 19 (NNUE) | Client-side chess evaluation & search | Industry standard browser chess engine |
| Next.js | 16.4.0 | Full-stack React framework | Existing project standard (`apps/web`) |
| Zustand | 5.0.1 | Client state management | Existing project store (`chessStore.ts`) |
| Vitest | 5.0.2 | Unit and integration testing | Existing project test runner |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Lucide React | 0.460.0 | UI icons | Buttons, navigation, controls |
| Tailwind CSS | 3.4.1 | Styling | Utility-first styling across web app |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Web Audio API | MP3/WAV asset files | Audio files increase bundle size and require network loading; Web Audio is instantaneous and zero-asset. |
| Native IndexedDB | Dexie.js / localForage | Dexie adds external dependency; native IndexedDB wrapper follows the exact established `cache-backend-web.ts` pattern with zero deps. |

**Installation:**
```bash
# No new external packages required — leveraging existing monorepo packages and browser APIs.
```

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| None (leveraging existing dependencies and browser built-ins) | — | — | — | — | [OK] | Approved |

## Architecture Patterns

### System Architecture Diagram

```
+-----------------------------------------------------------------------+
|                         Next.js App (apps/web)                        |
|  COOP: same-origin | COEP: credentialless (enables SharedArrayBuffer) |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
+-----------------------------------+-----------------------------------+
|                        Zustand Store (chessStore)                     |
|  - Play Modes (Analysis, Drill, Play vs Engine)                       |
|  - Active Engine Profile (Quick, Standard, Deep, Max)                 |
+-----------------------------------+-----------------------------------+
       |                            |                            |
       v                            v                            v
+--------------+        +--------------------+        +-------------------+
| Web Worker / |        | IndexedDB Analysis |        | Web Audio Synth & |
| Stockfish WAS|        | Store (`chess-     |        | CSS Animations    |
| (pthreads)   |        | game-analysis`)    |        | (Zero assets)     |
+--------------+        +--------------------+        +-------------------+
```

### Pattern 1: Multi-threaded WASM Worker with COOP/COEP Headers
**What:** Configuring Next.js response headers to allow `SharedArrayBuffer` in Web Workers while keeping API requests to `:3001` unblocked via `credentialless`.
**When to use:** Whenever Stockfish multi-threaded pthreads are initialized in `WasmStockfishEngine`.
**Example:**
```typescript
// Source: apps/web/next.config.ts
const nextConfig = {
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Embedder-Policy', value: 'credentialless' },
        ],
      },
    ];
  },
};
```

### Pattern 2: Native IndexedDB Game-Analysis Store
**What:** Async IndexedDB repository storing complete game analysis trees under `chess-game-analysis` database and `analyses` object store.
**When to use:** Persisting and retrieving multi-PV analysis results per game FEN/UUID.
**Example:**
```typescript
// Source: packages/core/src/cache-backend-web.ts pattern extended for games
export class IndexedDBGameAnalysisStore {
  private db: IDBDatabase | null = null;
  private readonly dbName = 'chess-game-analysis';
  private readonly storeName = 'analyses';
  private readonly version = 1;

  async init(): Promise<void> {
    if (typeof indexedDB === 'undefined') return;
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, this.version);
      req.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => { this.db = req.result; resolve(); };
      req.onerror = () => reject(req.error);
    });
  }
}
```

### Pattern 3: Web Audio Synthesis
**What:** Programmatic generation of sound effects (move, capture, check, win) using Web Audio API `AudioContext` and oscillators.
**When to use:** Triggering auditory feedback on chess move execution.
**Example:**
```typescript
export function playSound(type: 'move' | 'capture' | 'check' | 'win') {
  if (typeof window === 'undefined') return;
  const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  if (type === 'move') {
    osc.frequency.setValueAtTime(440, ctx.currentTime);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  } else if (type === 'capture') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, ctx.currentTime);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  }
}
```

## Anti-Patterns to Avoid
- **Using `require-corp` for COEP:** `require-corp` blocks cross-origin requests to FastAPI backend on `:3001` unless explicitly allowed by CORS headers on the server. `credentialless` permits cross-origin fetches/SSE automatically.
- **Importing WASM binary directly into bundle:** WASM and heavy worker scripts must be loaded from `/public` via `new Worker()`, never imported as modules into the main webpack bundle.
- **External audio/image asset loading:** Avoid loading MP3 files for audio feedback; Web Audio synthesis eliminates network overhead and codec issues.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| IndexedDB boilerplate | Custom IDB event listener spaghetti | Promisified IDB wrapper (`cache-backend-web.ts` pattern) | Prevents transaction lifecycle bugs and unhandled rejections. |
| Sound effects | Custom audio player with MP3 files | Web Audio API oscillator nodes | Zero bundle weight, instant playback, zero asset loading failures. |
| Move validation / rules | Custom board state machine | `@chess/core` (`ChessPosition`, `LegalTarget`) | Core already implements robust chess rules and validation. |

## Common Pitfalls

### Pitfall 1: SharedArrayBuffer blocked without COOP/COEP
**What goes wrong:** Multi-threaded Stockfish WASM fails to spawn worker threads or throws security exceptions regarding `SharedArrayBuffer`.
**Why it happens:** Modern browsers disable `SharedArrayBuffer` unless cross-origin isolation headers (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: credentialless`) are present.
**How to avoid:** Configure headers in Next.js `next.config.ts` and test with `crossOriginIsolated` check.

### Pitfall 2: COEP `require-corp` blocking SSE / API calls
**What goes wrong:** FastAPI backend connection on port 3001 fails with CORS / network errors when loading the web app.
**Why it happens:** `require-corp` enforces strict CORS on all sub-resources; `credentialless` allows anonymous cross-origin fetches.
**How to avoid:** Explicitly use `credentialless` for COEP.

## Code Examples

### Engine Profile Configuration
```typescript
export interface EngineProfile {
  name: 'Quick' | 'Standard' | 'Deep' | 'Max';
  depth: number;
  multipv: number;
  hash: number; // MB
  threads: number;
}

export const ENGINE_PROFILES: Record<string, EngineProfile> = {
  Quick: { name: 'Quick', depth: 12, multipv: 1, hash: 16, threads: 1 },
  Standard: { name: 'Standard', depth: 16, multipv: 2, hash: 32, threads: 2 },
  Deep: { name: 'Deep', depth: 20, multipv: 3, hash: 64, threads: 4 },
  Max: { name: 'Max', depth: 24, multipv: 5, hash: 128, threads: 4 },
};
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Single-threaded WASM Stockfish | Multi-threaded WASM with pthreads & SAB | Stockfish 15+ | Dramatic search speedup in browser environments. |
| Audio files (.mp3/.wav) | Web Audio API synthesis | HTML5 / ES6+ | Zero assets, zero latency sound effects. |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Browser supports `SharedArrayBuffer` under `credentialless` COEP | Architecture Patterns | Fallback to single-threaded worker if COEP is unsupported in specific enterprise environments. |

## Open Questions (RESOLVED)

1. **Exact thread count on low-core mobile devices** — **RESOLVED**
   - What we know: `navigator.hardwareConcurrency` provides core count.
   - What's unclear: Performance characteristics on low-end mobile devices when requesting 4 threads.
   - Recommendation: Cap worker threads at `Math.min(4, navigator.hardwareConcurrency || 1)` — **adopted** (see 02-01-PLAN.md Task 1 step 4 and T-02-03 mitigation).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Build & runtime | ✓ | 22.x | — |
| pnpm | Package management | ✓ | 9.x+ | — |
| Stockfish WASM | Engine analysis | ✓ | 19 | Single-thread worker fallback |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.0.2 + Playwright 1.63.0 |
| Config file | `vitest.config.mts` / `apps/web/vitest.config.mjs` |
| Quick run command | `pnpm --filter @chess/web test:unit` |
| Full suite command | `pnpm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| R5 | Engine profiles & multi-threaded WASM | unit | `pnpm --filter @chess/web test:unit` | ✅ |
| R6 | Multi-PV & ECO web wiring | unit | `pnpm --filter @chess/web test:unit` | ✅ |
| R7 | IndexedDB game analysis store | unit | `pnpm --filter @chess/core test` | ✅ |
| R8 | Interactive drills & coach | unit | `pnpm --filter @chess/core test` | ✅ |
| R9 | Web Audio & CSS animations | unit | `pnpm --filter @chess/web test:unit` | ✅ |

### Sampling Rate
- **Per task commit:** `pnpm --filter @chess/web test:unit`
- **Per wave merge:** `pnpm test`
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- None — existing test infrastructure covers all phase requirements.

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | N/A (client-side analysis app) |
| V3 Session Management | no | N/A |
| V4 Access Control | no | N/A |
| V5 Input Validation | yes | FEN & PGN sanitization in `@chess/core` |
| V6 Cryptography | no | N/A |

### Known Threat Patterns for Chess App
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Malformed FEN / PGN injection | Tampering | Strict regex validation in `@chess/core` parser |
| Worker Denial of Service | Denial of Service | Engine search timeout limits |

## Sources

### Primary (HIGH confidence)
- Existing codebase (`packages/core/src/cache-backend-web.ts`, `apps/web/next.config.ts`, `packages/engine/src/wasm.ts`)
- Next.js 16 documentation on headers and COOP/COEP configuration

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — Leverages existing monorepo packages and established patterns.
- Architecture: HIGH — Clear separation between Web Worker, IndexedDB, and React state.
- Pitfalls: HIGH — COOP/COEP header requirements well understood.

**Research date:** 2026-11-26
**Valid until:** 30 days
