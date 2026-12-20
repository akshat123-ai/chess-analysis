import { describe, it, expect, vi } from 'vitest';
import { NativeStockfishEngine } from '../src/native';
import { EventEmitter } from 'events';
import * as child_process from 'child_process';

vi.mock('child_process', () => {
  return {
    spawn: vi.fn(),
  };
});

class MockChildProcess extends EventEmitter {
  public stdout = new EventEmitter();
  public stdin: any = Object.assign(new EventEmitter(), { write: vi.fn() });
  public kill = vi.fn();
}

describe('NativeStockfishEngine', () => {
  it('should initialize and wait for readyok', async () => {
    process.env.STOCKFISH_PATH = 'mock/path';
    const mockProcess = new MockChildProcess() as any;
    vi.mocked(child_process.spawn).mockReturnValue(mockProcess);

    const engine = new NativeStockfishEngine();
    const initPromise = engine.init();
    
    expect(child_process.spawn).toHaveBeenCalledWith('mock/path', [], { stdio: ['pipe', 'pipe', 'pipe'] });
    
    mockProcess.stdout.emit('data', 'id name Mock\nreadyok\n');
    await initPromise;
  });

  it('should convert black-perspective scores to white-perspective', async () => {
    process.env.STOCKFISH_PATH = 'mock/path';
    const mockProcess = new MockChildProcess() as any;
    vi.mocked(child_process.spawn).mockReturnValue(mockProcess);

    const engine = new NativeStockfishEngine();
    const initPromise = engine.init();
    mockProcess.stdout.emit('data', 'readyok\n');
    await initPromise;

    // Analyze black to move FEN
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
    const analyzePromise = engine.analyze(fen, { depth: 10 });
    mockProcess.stdout.emit('data', 'readyok\n');
    await Promise.resolve();

    expect(mockProcess.stdin.write).toHaveBeenCalledWith(`position fen ${fen}\n`);
    expect(mockProcess.stdin.write).toHaveBeenCalledWith('go depth 10\n');

    // UCI sends positive score for black winning (since black is to move)
    mockProcess.stdout.emit('data', 'info depth 10 score cp 50\n');
    mockProcess.stdout.emit('data', 'bestmove e7e5\n');

    const result = await analyzePromise;
    
    // In white's perspective, black winning means negative score
    expect(result.evaluation.value).toBe(-50);
    expect(result.evaluation.kind).toBe('cp');
  });

  it('should keep white-perspective scores as is', async () => {
    process.env.STOCKFISH_PATH = 'mock/path';
    const mockProcess = new MockChildProcess() as any;
    vi.mocked(child_process.spawn).mockReturnValue(mockProcess);

    const engine = new NativeStockfishEngine();
    const initPromise = engine.init();
    mockProcess.stdout.emit('data', 'readyok\n');
    await initPromise;

    // Analyze white to move FEN
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const analyzePromise = engine.analyze(fen, { depth: 10 });
    mockProcess.stdout.emit('data', 'readyok\n');
    await Promise.resolve();

    // UCI sends positive score for white winning
    mockProcess.stdout.emit('data', 'info depth 10 score cp 50\n');
    mockProcess.stdout.emit('data', 'bestmove e2e4\n');

    const result = await analyzePromise;
    
    expect(result.evaluation.value).toBe(50);
    expect(result.evaluation.kind).toBe('cp');
  });

  // ===== Multi-PV tests =====

  it('sets MultiPV explicitly before each job and resets to 1 after', async () => {
    process.env.STOCKFISH_PATH = 'mock/path';
    const mockProcess = new MockChildProcess() as any;
    vi.mocked(child_process.spawn).mockReturnValue(mockProcess);

    const engine = new NativeStockfishEngine();
    const initPromise = engine.init();
    mockProcess.stdout.emit('data', 'readyok\n');
    await initPromise;

    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

    // First analyze with multipv=3
    const analyze1 = engine.analyze(fen, { depth: 10, multipv: 3 });
    mockProcess.stdout.emit('data', 'readyok\n');
    await Promise.resolve();
    mockProcess.stdout.emit('data', 'info depth 10 score cp 50 multipv 1\n');
    mockProcess.stdout.emit('data', 'info depth 10 score cp 40 multipv 2\n');
    mockProcess.stdout.emit('data', 'info depth 10 score cp 30 multipv 3\n');
    mockProcess.stdout.emit('data', 'bestmove e2e4\n');
    await analyze1;

    // Verify setoption MultiPV 3 was sent before go
    const setoptionCalls = mockProcess.stdin.write.mock.calls
      .map(c => c[0])
      .filter(s => s.includes('setoption name MultiPV'));
    expect(setoptionCalls).toContainEqual('setoption name MultiPV value 3\n');

    // Verify reset to 1 after job
    const resetCalls = mockProcess.stdin.write.mock.calls
      .map(c => c[0])
      .filter(s => s.includes('setoption name MultiPV value 1'));
    expect(resetCalls.length).toBeGreaterThanOrEqual(1);

    // Second analyze with multipv=1 (default) - should also send MultiPV=1 explicitly
    mockProcess.stdin.write.mockClear();
    const analyze2 = engine.analyze(fen, { depth: 10 });
    mockProcess.stdout.emit('data', 'readyok\n');
    await Promise.resolve();
    mockProcess.stdout.emit('data', 'info depth 10 score cp 60 multipv 1\n');
    mockProcess.stdout.emit('data', 'bestmove d2d4\n');
    await analyze2;

    const setoptionCalls2 = mockProcess.stdin.write.mock.calls
      .map(c => c[0])
      .filter(s => s.includes('setoption name MultiPV'));
    expect(setoptionCalls2).toContainEqual('setoption name MultiPV value 1\n');
  });

  it('filters options to UCI allowlist and ignores non-UCI keys', async () => {
    process.env.STOCKFISH_PATH = 'mock/path';
    const mockProcess = new MockChildProcess() as any;
    vi.mocked(child_process.spawn).mockReturnValue(mockProcess);

    const engine = new NativeStockfishEngine();
    const initPromise = engine.init();
    mockProcess.stdout.emit('data', 'readyok\n');
    await initPromise;

    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const analyzePromise = engine.analyze(
      fen, 
      { depth: 10, multipv: 2 },
      { 
        MultiPV: '2', 
        Hash: 128, 
        Threads: 2, 
        'UCI_LimitStrength': 'true', 
        UCI_Elo: 1800,
        'Skill Level': 15,
        invalidKey: 'should-be-ignored',
        jobId: 'test-123',
        retries: 1,
        pass: 'deep'
      }
    );

    mockProcess.stdout.emit('data', 'readyok\n');
    await Promise.resolve();
    mockProcess.stdout.emit('data', 'info depth 10 score cp 50 multipv 1\n');
    mockProcess.stdout.emit('data', 'info depth 10 score cp 40 multipv 2\n');
    mockProcess.stdout.emit('data', 'bestmove e2e4\n');
    await analyzePromise;

    const setoptionCalls = mockProcess.stdin.write.mock.calls
      .map(c => c[0])
      .filter(s => s.includes('setoption name'));

    // Allowlist keys should be set
    expect(setoptionCalls).toContainEqual('setoption name Hash value 128\n');
    expect(setoptionCalls).toContainEqual('setoption name Threads value 2\n');
    expect(setoptionCalls).toContainEqual('setoption name UCI_LimitStrength value true\n');
    expect(setoptionCalls).toContainEqual('setoption name UCI_Elo value 1800\n');
    expect(setoptionCalls).toContainEqual('setoption name Skill Level value 15\n');

    // Non-allowlist keys should NOT be set
    expect(setoptionCalls.some(s => s.includes('invalidKey'))).toBe(false);
    expect(setoptionCalls.some(s => s.includes('jobId'))).toBe(false);
    expect(setoptionCalls.some(s => s.includes('retries'))).toBe(false);
    expect(setoptionCalls.some(s => s.includes('pass'))).toBe(false);
  });

  it('collects multiple variations when multipv > 1', async () => {
    process.env.STOCKFISH_PATH = 'mock/path';
    const mockProcess = new MockChildProcess() as any;
    vi.mocked(child_process.spawn).mockReturnValue(mockProcess);

    const engine = new NativeStockfishEngine();
    const initPromise = engine.init();
    mockProcess.stdout.emit('data', 'readyok\n');
    await initPromise;

    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const analyzePromise = engine.analyze(fen, { depth: 10, multipv: 3 });
    mockProcess.stdout.emit('data', 'readyok\n');
    await Promise.resolve();

    // Send multipv info lines (out of order to test sorting)
    mockProcess.stdout.emit('data', 'info depth 10 score cp 30 multipv 3 pv e2e3\n');
    mockProcess.stdout.emit('data', 'info depth 10 score cp 50 multipv 1 pv e2e4\n');
    mockProcess.stdout.emit('data', 'info depth 10 score cp 40 multipv 2 pv d2d4\n');
    mockProcess.stdout.emit('data', 'bestmove e2e4\n');

    const result = await analyzePromise;

    // Primary evaluation (multipv 1)
    expect(result.evaluation.value).toBe(50);
    expect(result.evaluation.kind).toBe('cp');
    expect(result.evaluation.pv).toEqual(['e2e4']);
    expect(result.evaluation.multipv).toBe(1);

    // Variations array
    expect(result.variations).toBeDefined();
    expect(result.variations.length).toBe(3);

    // Variations sorted by multipv
    expect(result.variations[0].multipv).toBe(1);
    expect(result.variations[0].score.value).toBe(50);
    expect(result.variations[0].pv).toEqual(['e2e4']);

    expect(result.variations[1].multipv).toBe(2);
    expect(result.variations[1].score.value).toBe(40);
    expect(result.variations[1].pv).toEqual(['d2d4']);

    expect(result.variations[2].multipv).toBe(3);
    expect(result.variations[2].score.value).toBe(30);
    expect(result.variations[2].pv).toEqual(['e2e3']);

    // Result metadata
    expect(result.multipv).toBe(3);
    expect(result.bestMove).toBe('e2e4');
  });

  it('stop() clears currentInfosByMultipv Map and allows clean subsequent analysis', async () => {
    process.env.STOCKFISH_PATH = 'mock/path';
    const mockProcess = new MockChildProcess() as any;
    vi.mocked(child_process.spawn).mockReturnValue(mockProcess);

    const engine = new NativeStockfishEngine();
    const initPromise = engine.init();
    mockProcess.stdout.emit('data', 'readyok\n');
    await initPromise;

    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

    // Complete first analysis with multipv=3 (populates map, then clears on bestmove)
    const analyzePromise1 = engine.analyze(fen, { depth: 10, multipv: 3 });
    mockProcess.stdout.emit('data', 'readyok\n');
    await Promise.resolve();
    mockProcess.stdout.emit('data', 'info depth 10 score cp 30 multipv 3 pv e2e3\n');
    mockProcess.stdout.emit('data', 'info depth 10 score cp 50 multipv 1 pv e2e4\n');
    mockProcess.stdout.emit('data', 'info depth 10 score cp 40 multipv 2 pv d2d4\n');
    mockProcess.stdout.emit('data', 'bestmove e2e4\n');
    const result1 = await analyzePromise1;
    expect(result1.variations.length).toBe(3);

    // Now call stop() on idle engine (should be no-op but not throw)
    await engine.stop();

    // Second analysis with multipv=1 - map should be clean
    const analyzePromise2 = engine.analyze(fen, { depth: 10, multipv: 1 });
    mockProcess.stdout.emit('data', 'readyok\n');
    await Promise.resolve();
    mockProcess.stdout.emit('data', 'info depth 10 score cp 60 multipv 1\n');
    mockProcess.stdout.emit('data', 'bestmove d2d4\n');
    const result2 = await analyzePromise2;

    expect(result2.variations.length).toBe(1);
    expect(result2.variations[0].multipv).toBe(1);
  });

  it('stop() during active analysis rejects promise and clears map for next job', async () => {
    process.env.STOCKFISH_PATH = 'mock/path';
    const mockProcess = new MockChildProcess() as any;
    vi.mocked(child_process.spawn).mockReturnValue(mockProcess);

    const engine = new NativeStockfishEngine();
    const initPromise = engine.init();
    mockProcess.stdout.emit('data', 'readyok\n');
    await initPromise;

    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

    // Start analysis but don't send bestmove
    const analyzePromise = engine.analyze(fen, { depth: 10, multipv: 3 });
    mockProcess.stdout.emit('data', 'readyok\n');
    await Promise.resolve();
    
    // Send some info lines (populating the map)
    mockProcess.stdout.emit('data', 'info depth 5 score cp 10 multipv 1\n');
    mockProcess.stdout.emit('data', 'info depth 5 score cp 5 multipv 2\n');
    mockProcess.stdout.emit('data', 'info depth 5 score cp 0 multipv 3\n');

    // Call stop() - should reject pending analysis and clear map
    await engine.stop();

    // The promise should reject with cancellation
    await expect(analyzePromise).rejects.toThrow('Job cancelled');

    // Now simulate engine responding to stop with bestmove (clearing isAnalyzing)
    mockProcess.stdout.emit('data', 'bestmove e2e4\n');

    // Next analysis should work cleanly
    const analyzePromise2 = engine.analyze(fen, { depth: 10, multipv: 1 });
    mockProcess.stdout.emit('data', 'readyok\n');
    await Promise.resolve();
    mockProcess.stdout.emit('data', 'info depth 10 score cp 50 multipv 1\n');
    mockProcess.stdout.emit('data', 'bestmove e2e4\n');
    const result = await analyzePromise2;

    expect(result.variations.length).toBe(1);
    expect(result.variations[0].multipv).toBe(1);
  });

  it('disposes cleanly clearing Map and rejecting pending analysis', async () => {
    process.env.STOCKFISH_PATH = 'mock/path';
    const mockProcess = new MockChildProcess() as any;
    vi.mocked(child_process.spawn).mockReturnValue(mockProcess);

    const engine = new NativeStockfishEngine();
    const initPromise = engine.init();
    mockProcess.stdout.emit('data', 'readyok\n');
    await initPromise;

    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const analyzePromise = engine.analyze(fen, { depth: 10, multipv: 2 });

    // Dispose without completing
    await engine.dispose();

    // Should reject with 'Engine disposed'
    await expect(analyzePromise).rejects.toThrow('Engine disposed');
  });
});
