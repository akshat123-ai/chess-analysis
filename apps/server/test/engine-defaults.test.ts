import { describe, it, expect } from 'vitest';
import { spawn } from 'child_process';
import os from 'os';
import path from 'path';
import { validateConfig } from '../src/config';

describe('Engine Defaults for Containers (Stockfish 19 NumaPolicy & Threads)', () => {
  it('validates NumaPolicy and Threads options against real Stockfish 19 UCI output', async () => {
    const stockfishPath =
      process.env.STOCKFISH_PATH ||
      (process.platform === 'win32'
        ? path.resolve(__dirname, '../../../engines/stockfish/stockfish.exe')
        : '/usr/local/bin/stockfish');

    const uciOutput = await new Promise<string>((resolve, reject) => {
      const proc = spawn(stockfishPath, [], { stdio: ['pipe', 'pipe', 'pipe'] });
      let output = '';

      proc.stdout?.on('data', (d) => {
        output += d.toString();
        if (output.includes('uciok')) {
          proc.stdin?.write('quit\n');
        }
      });

      proc.on('error', reject);
      proc.on('close', () => resolve(output));

      proc.stdin?.write('uci\n');
    });

    // Stockfish 19 options
    expect(uciOutput).toContain('option name NumaPolicy type string default auto');
    expect(uciOutput).toContain('option name Threads type spin');
    expect(uciOutput).toContain('option name Hash type spin');
    expect(uciOutput).toContain('uciok');
  });

  it('proves setting NumaPolicy none is accepted by Stockfish 19', async () => {
    const stockfishPath =
      process.env.STOCKFISH_PATH ||
      (process.platform === 'win32'
        ? path.resolve(__dirname, '../../../engines/stockfish/stockfish.exe')
        : '/usr/local/bin/stockfish');

    const response = await new Promise<string>((resolve, reject) => {
      const proc = spawn(stockfishPath, [], { stdio: ['pipe', 'pipe', 'pipe'] });
      let output = '';

      proc.stdout?.on('data', (d) => {
        output += d.toString();
        if (output.includes('readyok')) {
          proc.stdin?.write('quit\n');
        }
      });

      proc.on('error', reject);
      proc.on('close', () => resolve(output));

      proc.stdin?.write('setoption name NumaPolicy value none\n');
      proc.stdin?.write('isready\n');
    });

    expect(response).toContain('readyok');
  });

  it('caps Threads to os.availableParallelism() and computes effectiveStockfishThreads', () => {
    const available = os.availableParallelism ? os.availableParallelism() : os.cpus().length;

    // 1. Thread count within available CPUs
    const configNormal = validateConfig({
      STOCKFISH_THREADS: '1',
    });
    expect(configNormal.effectiveStockfishThreads).toBe(1);

    // 2. Thread count exceeding available CPUs is capped to available CPUs
    const configOverLimit = validateConfig({
      STOCKFISH_THREADS: '64',
    });
    expect(configOverLimit.effectiveStockfishThreads).toBe(available);
  });
});
