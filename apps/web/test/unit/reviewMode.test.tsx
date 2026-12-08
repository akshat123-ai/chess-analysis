import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ReviewPanel } from '../../src/components/ReviewPanel';
import { CoachCard } from '../../src/components/CoachCard';

// Mock store
const mockSetReviewMode = vi.fn();
const mockSetActiveTab = vi.fn();
const mockBuildShareUrl = vi.fn();
const mockGoToPath = vi.fn();
const mockSetPreview = vi.fn();
const mockEnterDrill = vi.fn();
const mockGetCurrentPath = vi.fn(() => []);

const defaultFlags = {
  forced: false,
  onlyMove: false,
  mateCreated: false,
  mateLost: false,
  mateDelayed: false,
  needsDeeperAnalysis: false,
  decidedPosition: false,
  evalDisagreement: false,
};

const mockSummary = {
  white: { accuracy: 85, acpl: 25, counts: {} },
  black: { accuracy: 80, acpl: 30, counts: {} },
  criticalMoments: [
    { ply: 10, color: 'w', playedUci: 'e2e4', bestUci: 'd2d4', class: 'Inaccuracy', winPctLoss: 15, winPctBefore: 55, winPctAfter: 40 },
    { ply: 20, color: 'b', playedUci: 'e7e5', bestUci: 'd7d5', class: 'Mistake', winPctLoss: 25, winPctBefore: 50, winPctAfter: 25 },
  ],
  classifications: [],
  phaseAccuracy: { opening: 92.3, middlegame: 87.1, endgame: 95.8 },
  performanceElo: { white: 2150, black: 1980 },
};

const mockClassification = [
  { ply: 0, color: 'w' as const, playedUci: 'e2e4', class: 'Best' as const, winPctBefore: 50, winPctAfter: 50, winPctLoss: 0, accuracy: 100, cpLoss: 0, flags: defaultFlags, reliability: 'high' as const, bestUci: 'e2e4' },
  { ply: 1, color: 'b' as const, playedUci: 'e7e5', class: 'Good' as const, winPctBefore: 50, winPctAfter: 48, winPctLoss: 2, accuracy: 95, cpLoss: 15, flags: defaultFlags, reliability: 'high' as const, bestUci: 'd7d5' },
  { ply: 2, color: 'w' as const, playedUci: 'g1f3', class: 'Inaccuracy' as const, winPctBefore: 48, winPctAfter: 43, winPctLoss: 5, accuracy: 85, cpLoss: 35, flags: defaultFlags, reliability: 'high' as const, bestUci: 'b1c3' },
  { ply: 10, color: 'w' as const, playedUci: 'e2e4', class: 'Inaccuracy' as const, winPctBefore: 55, winPctAfter: 40, winPctLoss: 15, accuracy: 75, cpLoss: 85, flags: defaultFlags, reliability: 'high' as const, bestUci: 'd2d4', fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
  { ply: 20, color: 'b' as const, playedUci: 'e7e5', class: 'Mistake' as const, winPctBefore: 50, winPctAfter: 25, winPctLoss: 25, accuracy: 65, cpLoss: 150, flags: defaultFlags, reliability: 'high' as const, bestUci: 'd7d5', fenBefore: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2' },
];

const mockTree = {
  root: {
    fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
    children: [
      {
        fenBefore: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
        fenAfter: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2',
        children: [
          {
            fenBefore: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2',
            fenAfter: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
            children: [],
          },
        ],
      },
    ],
  },
};

const mockEvaluationsByFen = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1': {
    variations: [{ pv: ['e2e4'], evaluation: { cp: 20, mate: null } }],
  },
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1': {
    variations: [{ pv: ['e7e5'], evaluation: { cp: 15, mate: null } }],
  },
};

// Mock position for CoachCard tests
const mockPosition = {
  fen: () => 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  fenStr: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  turn: () => 'w',
};

vi.mock('../../src/store/chessStore', () => ({
  useChessStore: (selector: (s: any) => any) => {
    const state = {
      reviewMode: { active: true, currentPly: 0, autoPlay: { active: false, speed: 1 } },
      activeTab: 'review',
      summary: mockSummary,
      classification: mockClassification,
      evaluationsByFen: mockEvaluationsByFen,
      tree: mockTree,
      ecoCode: 'C20',
      annotations: { annotationsByFen: {} },
      setReviewMode: mockSetReviewMode,
      setActiveTab: mockSetActiveTab,
      buildShareUrl: mockBuildShareUrl,
      goToPath: mockGoToPath,
      setPreview: mockSetPreview,
      enterDrill: mockEnterDrill,
      getCurrentPath: mockGetCurrentPath,
    };
    return selector(state);
  },
  createStore: vi.fn(),
}));

vi.mock('@chess/core', async () => {
  const actual = await vi.importActual('@chess/core');
  return {
    ...actual,
    findCriticalPlies: vi.fn((summary: any, type: string) => {
      if (!summary?.criticalMoments) return [];
      return summary.criticalMoments.map((cm: any) => cm.ply);
    }),
    getCoachAdvice: vi.fn(() => ({
      category: 'inaccuracy',
      text: 'Inaccuracy — better: b1c3',
      refutation: 'Consider b1c3',
      motif: undefined,
    })),
  };
});

describe('CoachCard Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders "No analysis available" when classification is null', () => {
    render(
      <CoachCard
        classification={null}
        position={null}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    expect(screen.getByTestId('coach-card')).toHaveTextContent('No analysis available for this position.');
  });

  it('renders classification badge with correct symbol and color for Inaccuracy', () => {
    const classification = mockClassification[2]; // Inaccuracy
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    const badge = screen.getByTestId('coach-card-class-badge');
    expect(badge).toHaveTextContent('⁈ Inaccuracy');
    expect(badge).toHaveClass('text-[var(--class-inaccuracy)]');
  });

  it('renders classification badge with correct symbol and color for Blunder', () => {
    const classification = { ...mockClassification[2], class: 'Blunder' as const, winPctLoss: 35, cpLoss: 300 };
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    const badge = screen.getByTestId('coach-card-class-badge');
    expect(badge).toHaveTextContent('⁇ Blunder');
    expect(badge).toHaveClass('text-[var(--class-blunder)]');
  });

  it('renders swing with win% and cp loss', () => {
    const classification = mockClassification[2]; // Inaccuracy with 5% win loss, 35 cp
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    expect(screen.getByTestId('coach-card-swing')).toHaveTextContent('-5.0% win chance · 35 cp');
  });

  it('shows Retry Mistake button for Inaccuracy', () => {
    const classification = mockClassification[2]; // Inaccuracy
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    expect(screen.getByTestId('coach-card-retry')).toBeInTheDocument();
    expect(screen.getByTestId('coach-card-retry')).toHaveTextContent('Retry Mistake');
  });

  it('shows Retry Mistake button for Mistake', () => {
    const classification = mockClassification[4]; // Mistake
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    expect(screen.getByTestId('coach-card-retry')).toBeInTheDocument();
  });

  it('shows Retry Mistake button for Blunder', () => {
    const classification = { ...mockClassification[2], class: 'Blunder' as const, winPctLoss: 35, cpLoss: 300 };
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    expect(screen.getByTestId('coach-card-retry')).toBeInTheDocument();
  });

  it('shows Retry Mistake button for Missed Win', () => {
    const classification = { ...mockClassification[2], class: 'Missed Win' as const, winPctLoss: 25, cpLoss: 200 };
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    expect(screen.getByTestId('coach-card-retry')).toBeInTheDocument();
  });

  it('hides Retry Mistake button for Best move', () => {
    const classification = mockClassification[0]; // Best
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    expect(screen.queryByTestId('coach-card-retry')).not.toBeInTheDocument();
  });

  it('hides Retry Mistake button for Excellent move', () => {
    const classification = { ...mockClassification[0], class: 'Excellent' as const };
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    expect(screen.queryByTestId('coach-card-retry')).not.toBeInTheDocument();
  });

  it('hides Retry Mistake button for Good move', () => {
    const classification = mockClassification[1]; // Good
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    expect(screen.queryByTestId('coach-card-retry')).not.toBeInTheDocument();
  });

  it('hides Retry Mistake button for Book move', () => {
    const classification = { ...mockClassification[0], class: 'Book' as const };
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    expect(screen.queryByTestId('coach-card-retry')).not.toBeInTheDocument();
  });

  it('hides Retry Mistake button for Forced move', () => {
    const classification = { ...mockClassification[0], class: 'Forced' as const };
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    expect(screen.queryByTestId('coach-card-retry')).not.toBeInTheDocument();
  });

  it('calls onShowBestLine when Show Best Line button is clicked', () => {
    const onShowBestLine = vi.fn();
    const classification = mockClassification[2];
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={onShowBestLine}
        onRetryMistake={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId('coach-card-show-best'));
    expect(onShowBestLine).toHaveBeenCalledWith('b1c3');
  });

  it('calls onRetryMistake when Retry Mistake button is clicked', () => {
    const onRetryMistake = vi.fn();
    const classification = mockClassification[2];
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={onRetryMistake}
      />
    );
    fireEvent.click(screen.getByTestId('coach-card-retry'));
    expect(onRetryMistake).toHaveBeenCalledWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'b1c3', classification);
  });

  it('renders coach advice text when available', () => {
    const classification = mockClassification[2];
    render(
      <CoachCard
        classification={classification}
        position={mockPosition as any}
        variations={[]}
        ecoCode={undefined}
        onShowBestLine={vi.fn()}
        onRetryMistake={vi.fn()}
      />
    );
    expect(screen.getByTestId('coach-card-text')).toHaveTextContent('Inaccuracy — better: b1c3');
  });
});

describe('ReviewPanel Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders header with title', () => {
    render(<ReviewPanel />);
    expect(screen.getByText('Game Review')).toBeInTheDocument();
  });

  it('renders Share Link button', () => {
    render(<ReviewPanel />);
    expect(screen.getByTestId('share-link-btn')).toBeInTheDocument();
  });

  it('renders Exit Review button', () => {
    render(<ReviewPanel />);
    expect(screen.getByTestId('review-panel-exit')).toBeInTheDocument();
  });

  it('renders navigation buttons', () => {
    render(<ReviewPanel />);
    expect(screen.getByTestId('review-prev-ply')).toBeInTheDocument();
    expect(screen.getByTestId('review-next-ply')).toBeInTheDocument();
  });

  it('renders auto-play speed controls', () => {
    render(<ReviewPanel />);
    expect(screen.getByTestId('review-speed-group')).toBeInTheDocument();
    expect(screen.getByTestId('review-autoplay-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('review-speed-1x')).toBeInTheDocument();
    expect(screen.getByTestId('review-speed-1-5x')).toBeInTheDocument();
    expect(screen.getByTestId('review-speed-2x')).toBeInTheDocument();
  });

  it('renders progress indicator with ply counter', () => {
    render(<ReviewPanel />);
    expect(screen.getByTestId('review-ply-counter')).toBeInTheDocument();
    expect(screen.getByTestId('review-ply-counter')).toHaveTextContent('Ply 0 / 2');
  });

  it('renders critical moment counter when critical moments exist', () => {
    render(<ReviewPanel />);
    expect(screen.getByTestId('review-critical-counter')).toBeInTheDocument();
    expect(screen.getByTestId('review-critical-counter')).toHaveTextContent('Critical Moment 1 of 2');
  });

  it('renders phase accuracy and performance elo in header', () => {
    render(<ReviewPanel />);
    expect(screen.getByTestId('phase-accuracy-opening')).toHaveTextContent('Opening: 92.3%');
    expect(screen.getByTestId('phase-accuracy-middlegame')).toHaveTextContent('Middlegame: 87.1%');
    expect(screen.getByTestId('phase-accuracy-endgame')).toHaveTextContent('Endgame: 95.8%');
    expect(screen.getByTestId('performance-elo-white')).toHaveTextContent('White: 2150');
    expect(screen.getByTestId('performance-elo-black')).toHaveTextContent('Black: 1980');
  });

  it('calls buildShareUrl when Share Link is clicked', async () => {
    mockBuildShareUrl.mockResolvedValue('https://example.com#s=abc123');
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      writable: true,
    });
    render(<ReviewPanel />);
    await act(async () => {
      fireEvent.click(screen.getByTestId('share-link-btn'));
    });
    expect(mockBuildShareUrl).toHaveBeenCalled();
  });

  it('shows toast after copying link', async () => {
    mockBuildShareUrl.mockResolvedValue('https://example.com#s=abc123');
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      writable: true,
    });
    render(<ReviewPanel />);
    await act(async () => {
      fireEvent.click(screen.getByTestId('share-link-btn'));
    });
    expect(screen.getByTestId('share-link-toast')).toBeInTheDocument();
    expect(screen.getByTestId('share-link-toast')).toHaveTextContent('Link copied');
  });

  it('shows TOO_LONG toast with Download action when buildShareUrl throws TOO_LONG', async () => {
    mockBuildShareUrl.mockRejectedValue(new Error('TOO_LONG'));
    render(<ReviewPanel />);
    await act(async () => {
      fireEvent.click(screen.getByTestId('share-link-btn'));
    });
    expect(screen.getByTestId('share-link-toast')).toBeInTheDocument();
    expect(screen.getByTestId('share-link-toast')).toHaveTextContent('Game too long for URL — use Download .pgn');
    expect(screen.getByTestId('share-link-toast-action')).toHaveTextContent('Download .pgn');
  });

  it('prev ply button is disabled at ply 0', () => {
    render(<ReviewPanel />);
    expect(screen.getByTestId('review-prev-ply')).toBeDisabled();
  });

  it('next ply button is enabled when not at end', () => {
    render(<ReviewPanel />);
    expect(screen.getByTestId('review-next-ply')).not.toBeDisabled();
  });

  it('renders CoachCard with current classification', () => {
    render(<ReviewPanel />);
    // At ply 0, classification is "Best"
    expect(screen.getByTestId('coach-card-class-badge')).toHaveTextContent('★ Best');
  });

  it('Show Best Line button in CoachCard calls setPreview', () => {
    render(<ReviewPanel />);
    const showBestBtn = screen.getByTestId('coach-card-show-best');
    fireEvent.click(showBestBtn);
    expect(mockSetPreview).toHaveBeenCalledWith(['e2e4']);
  });

  it('Retry Mistake button not visible for Best move at ply 0', () => {
    render(<ReviewPanel />);
    expect(screen.queryByTestId('coach-card-retry')).not.toBeInTheDocument();
  });

  it('has correct auto-play speed default', () => {
    render(<ReviewPanel />);
    const speed1x = screen.getByTestId('review-speed-1x');
    expect(speed1x).toHaveAttribute('aria-checked', 'true');
  });

  it('has correct auto-play toggle default (paused)', () => {
    render(<ReviewPanel />);
    const toggle = screen.getByTestId('review-autoplay-toggle');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(toggle).toHaveTextContent('▶');
  });

  it('navigation controls container has correct structure', () => {
    render(<ReviewPanel />);
    const navContainer = screen.getByTestId('review-prev-ply').parentElement;
    expect(navContainer).toBeInTheDocument();
    expect(screen.getByTestId('review-next-ply')).toBeInTheDocument();
  });

  it('progress indicator has role status and aria-live polite', () => {
    render(<ReviewPanel />);
    const progress = screen.getByTestId('review-ply-counter').parentElement;
    expect(progress).toHaveAttribute('role', 'status');
    expect(progress).toHaveAttribute('aria-live', 'polite');
  });

  it('speed chips are radiogroup with proper aria', () => {
    render(<ReviewPanel />);
    const speedGroup = screen.getByTestId('review-speed-group');
    expect(speedGroup).toHaveAttribute('role', 'radiogroup');
    expect(speedGroup).toHaveAttribute('aria-label', 'Auto-play speed');
  });
});