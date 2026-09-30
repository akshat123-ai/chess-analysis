import { describe, it, expect, vi } from 'vitest';
import { UciClient } from '../src/uci';

describe('UciClient', () => {
  it('should set ready state on readyok', () => {
    const onReady = vi.fn();
    const sender = vi.fn();
    const client = new UciClient(sender, { onReady });

    expect(client.isReady()).toBe(false);
    client.receive('id name Stockfish 19\nreadyok\n');
    expect(client.isReady()).toBe(true);
    expect(onReady).toHaveBeenCalled();
  });

  it('should parse info lines correctly', () => {
    const onInfo = vi.fn();
    const sender = vi.fn();
    const client = new UciClient(sender, { onInfo });

    client.receive('info depth 20 score cp 120 nodes 1000 nps 500 time 200 multipv 1 pv e2e4 e7e5\n');
    expect(onInfo).toHaveBeenCalledWith({
      depth: 20,
      scoreCp: 120,
      nodes: 1000,
      nps: 500,
      time: 200,
      multipv: 1,
      pv: ['e2e4', 'e7e5']
    });

    client.receive('info depth 21 score mate 3 pv f3e5\n');
    expect(onInfo).toHaveBeenCalledWith({
      depth: 21,
      scoreMate: 3,
      pv: ['f3e5']
    });
  });

  it('should parse bestmove', () => {
    const onBestMove = vi.fn();
    const sender = vi.fn();
    const client = new UciClient(sender, { onBestMove });

    client.receive('bestmove e2e4 ponder e7e5\n');
    expect(onBestMove).toHaveBeenCalledWith('e2e4', 'e7e5');

    client.receive('bestmove d2d4\n');
    expect(onBestMove).toHaveBeenCalledWith('d2d4', undefined);
  });

  it('should send commands to stdin via sender', () => {
    const sender = vi.fn();
    const client = new UciClient(sender);

    client.sendCommand('go depth 20');
    expect(sender).toHaveBeenCalledWith('go depth 20\n');
  });

  it('handles fragmented stdout data', () => {
    const onInfo = vi.fn();
    const sender = vi.fn();
    const client = new UciClient(sender, { onInfo });

    client.receive('info depth ');
    client.receive('22 score cp 100\n');
    
    expect(onInfo).toHaveBeenCalledWith({
      depth: 22,
      scoreCp: 100
    });
  });

  it('should track analyzing state', () => {
    const sender = vi.fn();
    const client = new UciClient(sender);

    expect(client.isAnalyzing()).toBe(false);
    client.sendCommand('go depth 20');
    expect(client.isAnalyzing()).toBe(true);

    client.receive('bestmove e2e4\n');
    expect(client.isAnalyzing()).toBe(false);
  });

  it('should parse score cp (White to move)', () => {
    const onInfo = vi.fn();
    const client = new UciClient(vi.fn(), { onInfo });
    client.setTurn(true);
    client.receive('info depth 10 score cp 50\n');
    expect(onInfo).toHaveBeenCalledWith({ depth: 10, scoreCp: 50 });
  });

  it('should parse score mate (positive and negative) (White to move)', () => {
    const onInfo = vi.fn();
    const client = new UciClient(vi.fn(), { onInfo });
    client.setTurn(true);
    client.receive('info depth 10 score mate 3\n');
    expect(onInfo).toHaveBeenCalledWith({ depth: 10, scoreMate: 3 });
    client.receive('info depth 10 score mate -3\n');
    expect(onInfo).toHaveBeenCalledWith({ depth: 10, scoreMate: -3 });
  });

  it('should parse lowerbound/upperbound and flip them for Black', () => {
    const onInfo = vi.fn();
    const client = new UciClient(vi.fn(), { onInfo });
    client.setTurn(false);
    
    // Original: score cp 120 lowerbound -> Black is better by 120, wait, it's just CP.
    // If black engine says "cp 120 lowerbound", it means eval >= 120 (from Black's perspective).
    // In white's perspective, eval <= -120, so upperbound.
    // Our info object currently doesn't store bounds, so it's a no-op right now, but it flips the sign of cp.
    client.receive('info depth 10 score cp 120 lowerbound\n');
    expect(onInfo).toHaveBeenCalledWith({ depth: 10, scoreCp: -120 });
  });

  it('should parse MultiPV lines', () => {
    const onInfo = vi.fn();
    const client = new UciClient(vi.fn(), { onInfo });
    client.receive('info depth 10 multipv 1 score cp 100 pv e2e4\n');
    expect(onInfo).toHaveBeenCalledWith({ depth: 10, multipv: 1, scoreCp: 100, pv: ['e2e4'] });
    client.receive('info depth 10 multipv 2 score cp 50 pv d2d4\n');
    expect(onInfo).toHaveBeenCalledWith({ depth: 10, multipv: 2, scoreCp: 50, pv: ['d2d4'] });
  });

  it('should handle a line split across two chunks', () => {
    const onInfo = vi.fn();
    const client = new UciClient(vi.fn(), { onInfo });
    client.receive('info depth 10 ');
    client.receive('score cp 50\n');
    expect(onInfo).toHaveBeenCalledWith({ depth: 10, scoreCp: 50 });
  });

  it('should ignore garbage lines', () => {
    const onInfo = vi.fn();
    const client = new UciClient(vi.fn(), { onInfo });
    client.receive('some random garbage output from stockfish\n');
    client.receive('info depth 10 score cp 50\n');
    expect(onInfo).toHaveBeenCalledTimes(1);
    expect(onInfo).toHaveBeenCalledWith({ depth: 10, scoreCp: 50 });
  });

  it('should flip Black-to-move positions correctly', () => {
    const onInfo = vi.fn();
    const client = new UciClient(vi.fn(), { onInfo });
    client.setTurn(false);
    
    client.receive('info depth 10 score cp 50\n');
    expect(onInfo).toHaveBeenCalledWith({ depth: 10, scoreCp: -50 });
    
    client.receive('info depth 10 score cp -50\n');
    expect(onInfo).toHaveBeenCalledWith({ depth: 10, scoreCp: 50 });
    
    client.receive('info depth 10 score mate 3\n');
    expect(onInfo).toHaveBeenCalledWith({ depth: 10, scoreMate: -3 });
    
    client.receive('info depth 10 score mate -3\n');
    expect(onInfo).toHaveBeenCalledWith({ depth: 10, scoreMate: 3 });
  });
});
