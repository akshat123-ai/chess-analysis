import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { EngineDebugPanel } from '../../src/components/EngineDebugPanel';
import { ChessEngine, AnalysisResult, AnalysisLimits } from '@chess/core';

class MockEngine implements ChessEngine {
  public shouldFail = false;
  
  async init(): Promise<void> {}
  async dispose(): Promise<void> {}
  async isReady(): Promise<boolean> { return true; }
  async stop(): Promise<void> {}
  async analyze(fen: string, limits: AnalysisLimits): Promise<AnalysisResult> {
    if (this.shouldFail) {
      throw new Error('Mock engine crash');
    }
    // Simulate some delay for loading state
    await new Promise(resolve => setTimeout(resolve, 50));
    return {
      fen,
      depth: limits.depth || 10,
      evaluation: {
        kind: 'cp',
        value: 125,
        pv: ['e2e4', 'e7e5'],
        depth: limits.depth || 10,
        multipv: 1
      }
    };
  }
}

describe('EngineDebugPanel', () => {
  it('should render loading state and then result state', async () => {
    const engine = new MockEngine();
    render(<EngineDebugPanel engine={engine} fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" depth={15} />);
    
    // Initially loading
    expect(screen.getByTestId('engine-loading')).toBeDefined();
    
    // Wait for result
    await waitFor(() => {
      expect(screen.getByTestId('engine-result')).toBeDefined();
    });
    
    // Loading should be gone
    expect(screen.queryByTestId('engine-loading')).toBeNull();
    
    const resultElement = screen.getByTestId('engine-result');
    expect(resultElement.textContent).toContain('Evaluation: 125');
    expect(resultElement.textContent).toContain('Best Move: e2e4');
    expect(resultElement.textContent).toContain('Depth: 15');
  });

  it('should render error state if engine throws', async () => {
    const engine = new MockEngine();
    engine.shouldFail = true;
    render(<EngineDebugPanel engine={engine} fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" />);
    
    // Wait for error
    await waitFor(() => {
      expect(screen.getByTestId('engine-error')).toBeDefined();
    });
    
    const errorElement = screen.getByTestId('engine-error');
    expect(errorElement.textContent).toContain('Error: Mock engine crash');
  });
});
