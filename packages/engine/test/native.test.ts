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

    // UCI sends positive score for white winning
    mockProcess.stdout.emit('data', 'info depth 10 score cp 50\n');
    mockProcess.stdout.emit('data', 'bestmove e2e4\n');

    const result = await analyzePromise;
    
    expect(result.evaluation.value).toBe(50);
    expect(result.evaluation.kind).toBe('cp');
  });
});
