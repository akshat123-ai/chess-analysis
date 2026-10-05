import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AnalysisPanel } from '../../src/components/AnalysisPanel';
import { useChessStore } from '../../src/store/chessStore';

vi.mock('../../src/store/chessStore', () => ({
  useChessStore: vi.fn(),
}));

describe('AnalysisPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const mockState = {
      tree: { root: { children: [] } },
      currentPath: [],
      goToPath: vi.fn(),
      addAnalysisResult: vi.fn(),
    };
    (useChessStore as any).mockImplementation((selector?: any) =>
      typeof selector === 'function' ? selector(mockState) : mockState
    );
    (useChessStore as any).getState = () => mockState;
    
    class MockEventSource {
      addEventListener = vi.fn();
      close = vi.fn();
    }
    global.EventSource = MockEventSource as any;
    
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ jobId: '123' })
    }) as any;
  });

  it('renders start button', () => {
    render(<AnalysisPanel />);
    expect(screen.getByText('Start Full Analysis')).toBeDefined();
  });

  it('handles progress events and updates UI', async () => {
    const messageHandlers: Record<string, (e: any) => void> = {};
    
    class MockEventSource2 {
      addEventListener(type: string, handler: any) {
        messageHandlers[type] = handler;
      }
      close() {}
    }
    global.EventSource = MockEventSource2 as any;

    render(<AnalysisPanel />);
    fireEvent.click(screen.getByText('Start Full Analysis'));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalled();
    });

    // Simulate start event
    if (messageHandlers['start']) {
      messageHandlers['start']({ data: JSON.stringify({ total: 10 }) });
    }
    
    // Simulate progress event
    if (messageHandlers['progress']) {
      messageHandlers['progress']({ data: JSON.stringify({ current: 5, total: 10 }) });
    }

    await waitFor(() => {
      expect(screen.getByText('5 / 10')).toBeDefined();
    });
  });

  it('shows error banner on API error', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('Network Error')) as any;
    
    render(<AnalysisPanel />);
    fireEvent.click(screen.getByText('Start Full Analysis'));

    await waitFor(() => {
      expect(screen.getByText('Network Error')).toBeDefined();
    });
  });

  it('calls cancel API when cancel button is clicked', async () => {
    render(<AnalysisPanel />);
    fireEvent.click(screen.getByText('Start Full Analysis'));

    await waitFor(() => {
      expect(screen.getByText('Cancel')).toBeDefined();
    });

    fireEvent.click(screen.getByText('Cancel'));
    
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/jobs/123'), { method: 'DELETE' });
    });
  });
  
  it('shows fallback notice when server is busy', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      text: async () => 'SERVER_BUSY'
    }) as any;
    
    render(<AnalysisPanel />);
    fireEvent.click(screen.getByText('Start Full Analysis'));

    await waitFor(() => {
      expect(screen.getByText(/SERVER_BUSY/i)).toBeDefined();
    });
  });

  it('renders class as text plus symbol (never color only)', () => {
    const mockClassifications = [
      {
        ply: 1,
        color: 'w' as const,
        playedUci: 'e2e4',
        class: 'Best' as const,
        winPctBefore: 50,
        winPctAfter: 50,
        winPctLoss: 0,
        accuracy: 100,
        cpLoss: 0,
        flags: {
          forced: false,
          onlyMove: false,
          mateCreated: false,
          mateLost: false,
          mateDelayed: false,
          needsDeeperAnalysis: false,
          decidedPosition: false,
        },
        reliability: 'high' as const,
      },
      {
        ply: 2,
        color: 'b' as const,
        playedUci: 'f7f6',
        class: 'Blunder' as const,
        winPctBefore: 50,
        winPctAfter: 20,
        winPctLoss: 30,
        accuracy: 24.5,
        cpLoss: 250,
        flags: {
          forced: false,
          onlyMove: false,
          mateCreated: false,
          mateLost: false,
          mateDelayed: false,
          needsDeeperAnalysis: false,
          decidedPosition: false,
        },
        reliability: 'high' as const,
      },
    ];

    render(<AnalysisPanel initialClassification={mockClassifications} />);

    const bestLabel = screen.getByTestId('class-label-1');
    expect(bestLabel.textContent).toContain('Best');
    expect(bestLabel.textContent).toContain('★');

    const blunderLabel = screen.getByTestId('class-label-2');
    expect(blunderLabel.textContent).toContain('Blunder');
    expect(blunderLabel.textContent).toContain('⁇');
  });

  it('renders per-player accuracy display', () => {
    const mockSummary = {
      white: {
        accuracy: 94.2,
        acpl: 12.5,
        counts: {
          Brilliant: 0,
          Great: 1,
          Best: 5,
          Excellent: 2,
          Good: 1,
          Inaccuracy: 0,
          Mistake: 0,
          Blunder: 0,
          'Missed Win': 0,
          Forced: 0,
          Book: 0,
        },
      },
      black: {
        accuracy: 71.8,
        acpl: 45.0,
        counts: {
          Brilliant: 0,
          Great: 0,
          Best: 3,
          Excellent: 1,
          Good: 1,
          Inaccuracy: 2,
          Mistake: 1,
          Blunder: 1,
          'Missed Win': 0,
          Forced: 0,
          Book: 0,
        },
      },
      criticalMoments: [],
    };

    render(<AnalysisPanel initialSummary={mockSummary} />);

    expect(screen.getByTestId('white-accuracy').textContent).toBe('94.2%');
    expect(screen.getByTestId('black-accuracy').textContent).toBe('71.8%');
  });

  it('renders per-player class counts', () => {
    const mockSummary = {
      white: {
        accuracy: 90.0,
        acpl: 15.0,
        counts: {
          Brilliant: 1,
          Great: 0,
          Best: 4,
          Excellent: 2,
          Good: 1,
          Inaccuracy: 0,
          Mistake: 0,
          Blunder: 0,
          'Missed Win': 0,
          Forced: 0,
          Book: 0,
        },
      },
      black: {
        accuracy: 65.0,
        acpl: 60.0,
        counts: {
          Brilliant: 0,
          Great: 0,
          Best: 2,
          Excellent: 1,
          Good: 0,
          Inaccuracy: 1,
          Mistake: 2,
          Blunder: 1,
          'Missed Win': 0,
          Forced: 0,
          Book: 0,
        },
      },
      criticalMoments: [],
    };

    render(<AnalysisPanel initialSummary={mockSummary} />);

    const whiteCounts = screen.getByTestId('white-counts');
    expect(whiteCounts.textContent).toContain('Brilliant !!: 1');
    expect(whiteCounts.textContent).toContain('Best ★: 4');

    const blackCounts = screen.getByTestId('black-counts');
    expect(blackCounts.textContent).toContain('Mistake ?: 2');
    expect(blackCounts.textContent).toContain('Blunder ⁇: 1');
  });

  it('navigates to next mistake on button click through the store', () => {
    const mockGoToPath = vi.fn();
    const testState = {
      tree: { root: { children: [] } },
      currentPath: [], // at start (ply 0)
      goToPath: mockGoToPath,
    };
    (useChessStore as any).mockImplementation((selector?: any) =>
      typeof selector === 'function' ? selector(testState) : testState
    );
    (useChessStore as any).getState = () => testState;

    const mockSummary = {
      white: {
        accuracy: 90.0,
        acpl: 15.0,
        counts: {
          Brilliant: 0,
          Great: 0,
          Best: 4,
          Excellent: 0,
          Good: 0,
          Inaccuracy: 0,
          Mistake: 0,
          Blunder: 0,
          'Missed Win': 0,
          Forced: 0,
          Book: 0,
        },
      },
      black: {
        accuracy: 65.0,
        acpl: 60.0,
        counts: {
          Brilliant: 0,
          Great: 0,
          Best: 2,
          Excellent: 0,
          Good: 0,
          Inaccuracy: 0,
          Mistake: 1,
          Blunder: 1,
          'Missed Win': 0,
          Forced: 0,
          Book: 0,
        },
      },
      criticalMoments: [
        {
          ply: 4,
          color: 'b' as const,
          class: 'Blunder' as const,
          winPctBefore: 50,
          winPctAfter: 25,
          winPctLoss: 25,
          accuracy: 25,
          playedUci: 'f7f6',
        },
        {
          ply: 2,
          color: 'b' as const,
          class: 'Mistake' as const,
          winPctBefore: 50,
          winPctAfter: 38,
          winPctLoss: 12,
          accuracy: 55,
          playedUci: 'd7d6',
        },
      ],
    };

    render(<AnalysisPanel initialSummary={mockSummary} />);

    const nextBtn = screen.getByTestId('next-mistake-btn');
    expect(nextBtn).toBeDefined();

    fireEvent.click(nextBtn);

    // First mistake above ply 0 is ply 2
    expect(mockGoToPath).toHaveBeenCalledWith([0, 0]);
  });
});
