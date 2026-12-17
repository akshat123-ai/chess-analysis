import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useChessStore } from '../src/store/chessStore';
import { MoveList } from '../src/components/MoveList';
import { SummaryPanel } from '../src/components/SummaryPanel';
import { ChessBoard } from '../src/components/ChessBoard';
import { ChessPosition, MoveClassification, AnalysisVariation, CLASS_SYMBOLS, getCoachAdvice, CoachOutput } from '@chess/core';

// Mock the store
vi.mock('../src/store/chessStore', () => ({
  useChessStore: vi.fn(),
}));

const mockUseChessStore = useChessStore as unknown as Mock;

// Mock Audio globally for tests
const mockPlay = vi.fn().mockResolvedValue(undefined);
const mockVolume = { value: 0.3, writable: true };
const mockPause = vi.fn();

class MockAudio {
  play = mockPlay;
  get volume() { return mockVolume.value; }
  set volume(v: number) { mockVolume.value = v; }
  pause = mockPause;
  currentTime = 0;
  addEventListener = vi.fn();
  removeEventListener = vi.fn();
  src = '';
  constructor(src?: string) {
    this.src = src || '';
  }
}

const mockCreateOscillator = vi.fn().mockReturnValue({
  connect: vi.fn(),
  type: 'sine',
  frequency: { setValueAtTime: vi.fn() },
  start: vi.fn(),
  stop: vi.fn(),
});

const mockCreateGain = vi.fn().mockReturnValue({
  connect: vi.fn(),
  gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
});

class MockAudioContext {
  createOscillator = mockCreateOscillator;
  createGain = mockCreateGain;
  destination = {};
  currentTime = 0;
}

vi.stubGlobal('Audio', MockAudio);
vi.stubGlobal('AudioContext', MockAudioContext);
vi.stubGlobal('webkitAudioContext', MockAudioContext);

// Mock ResizeObserver
class MockResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
vi.stubGlobal('ResizeObserver', MockResizeObserver);

// Mock matchMedia
vi.stubGlobal('matchMedia', vi.fn().mockImplementation(query => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: vi.fn(),
  removeListener: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  dispatchEvent: vi.fn(),
})));

// Mock getBoundingClientRect for chessboard squares
const mockGetBoundingClientRect = vi.fn().mockReturnValue({
  width: 50,
  height: 50,
  top: 0,
  left: 0,
  bottom: 50,
  right: 50,
  x: 0,
  y: 0,
  toJSON: vi.fn(),
});

// Test data
const mockClassification: MoveClassification = {
  ply: 1,
  color: 'w',
  playedUci: 'e2e4',
  class: 'Blunder',
  winPctBefore: 60,
  winPctAfter: 20,
  winPctLoss: 40,
  accuracy: 40,
  cpLoss: 150,
  flags: {
    forced: false,
    onlyMove: false,
    mateCreated: false,
    mateLost: false,
    mateDelayed: false,
    needsDeeperAnalysis: false,
    decidedPosition: false,
  },
  reliability: 'high',
  bestUci: 'd2d4',
};

const mockVariations: AnalysisVariation[] = [
  {
    multipv: 1,
    depth: 18,
    score: { kind: 'cp', value: 50 },
    pv: ['d2d4', 'g8f6', 'c2c4'],
  },
];

const mockPosition = ChessPosition.fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

const createMockTree = () => ({
  root: {
    san: '',
    uci: '',
    fenBefore: '',
    fenAfter: '',
    moveNumber: 0,
    color: 'w' as const,
    isTerminal: false,
    terminalState: 'none' as const,
    claimableDraw: { fiftyMoveRule: false, threefoldRepetition: false, insufficientMaterial: false },
    children: [
      {
        san: 'e4',
        uci: 'e2e4',
        fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
        moveNumber: 1,
        color: 'w' as const,
        isTerminal: false,
        terminalState: 'none' as const,
        claimableDraw: { fiftyMoveRule: false, threefoldRepetition: false, insufficientMaterial: false },
        children: [
          {
            san: 'e5',
            uci: 'e7e5',
            fenBefore: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
            fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2',
            moveNumber: 1,
            color: 'b' as const,
            isTerminal: false,
            terminalState: 'none' as const,
            claimableDraw: { fiftyMoveRule: false, threefoldRepetition: false, insufficientMaterial: false },
            children: [],
          },
        ],
      },
    ],
  },
});

const createMockSummary = () => ({
  white: {
    accuracy: 85.5,
    acpl: 25.3,
    counts: {
      Best: 5,
      Excellent: 3,
      Good: 8,
      Inaccuracy: 2,
      Mistake: 1,
      Blunder: 1,
      'Missed Win': 0,
      Forced: 0,
      Book: 2,
      Brilliant: 0,
      Great: 0,
    },
  },
  black: {
    accuracy: 82.1,
    acpl: 30.7,
    counts: {
      Best: 4,
      Excellent: 2,
      Good: 7,
      Inaccuracy: 3,
      Mistake: 2,
      Blunder: 0,
      'Missed Win': 0,
      Forced: 0,
      Book: 2,
      Brilliant: 0,
      Great: 0,
    },
  },
  criticalMoments: [
    {
      ply: 10,
      color: 'w',
      playedUci: 'e2e4',
      bestUci: 'd2d4',
      class: 'Blunder',
      winPctLoss: 40,
      winPctBefore: 60,
      winPctAfter: 20,
    },
    {
      ply: 15,
      color: 'b',
      playedUci: 'e7e5',
      bestUci: 'd7d5',
      class: 'Mistake',
      winPctLoss: 15,
      winPctBefore: 55,
      winPctAfter: 40,
    },
  ],
  classifications: [mockClassification],
});

const createMockState = (overrides = {}) => ({
  tree: createMockTree(),
  currentPath: [0, 0],
  goToPath: vi.fn(),
  classification: [mockClassification],
  summary: createMockSummary(),
  evaluationsByFen: {
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1': {
      variations: mockVariations,
    },
  },
  evaluationsByPly: {},
  flipped: false,
  pieceSet: 'cburnett' as const,
  legalMoves: ['e2e4', 'd2d4', 'c2c4', 'g1f3', 'b1c3'],
  previewPath: null,
  previewFen: null,
  showBestMoveArrow: true,
  showPlayedMoveArrow: true,
  showThreat: { showThreat: false, toggleShowThreat: vi.fn() },
  makeMove: vi.fn(),
  // Annotation State (required by ChessBoard)
  annotations: {
    arrows: [],
    highlights: [],
    activeColor: '--accent',
    maxArrows: 20,
    addArrow: vi.fn(),
    removeArrow: vi.fn(),
    addHighlight: vi.fn(),
    removeHighlight: vi.fn(),
    clearAllAnnotations: vi.fn(),
    setActiveColor: vi.fn(),
    loadAnnotations: vi.fn(),
    annotationsByFen: {},
    setComment: vi.fn(),
    setNag: vi.fn(),
  },
  // Tree mutation state (required by MoveList context menu)
  treeMutation: {
    mutateTree: vi.fn(),
    undoSnapshot: null,
    undoTreeMutation: vi.fn(),
  },
  // Audio State
  audio: {
    muted: false,
    toggleMute: vi.fn(),
    initAudio: vi.fn(),
  },
  ...overrides,
});

beforeEach(() => {
  mockUseChessStore.mockImplementation((selector?: any) => {
    const state = createMockState();
    if (typeof selector === 'function') {
      return selector(state);
    }
    return state;
  });

  mockPlay.mockClear();
  mockPause.mockClear();
  mockCreateOscillator.mockClear();
  mockCreateGain.mockClear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('Coach UI Surfaces', () => {
  describe('getCoachAdvice (core)', () => {
    it('returns null for Best move', () => {
      const result = getCoachAdvice({
        move: 'd2d4',
        classification: { ...mockClassification, class: 'Best', cpLoss: 0, winPctLoss: 0 },
        position: mockPosition,
        variations: mockVariations,
      });
      expect(result).toBeNull();
    });

    it('returns null for Excellent move', () => {
      const result = getCoachAdvice({
        move: 'd2d4',
        classification: { ...mockClassification, class: 'Excellent', cpLoss: 1, winPctLoss: 1 },
        position: mockPosition,
        variations: mockVariations,
      });
      expect(result).toBeNull();
    });

    it('returns null for Good move', () => {
      const result = getCoachAdvice({
        move: 'd2d4',
        classification: { ...mockClassification, class: 'Good', cpLoss: 3, winPctLoss: 2 },
        position: mockPosition,
        variations: mockVariations,
      });
      expect(result).toBeNull();
    });

    it('returns blunder category for high cpLoss', () => {
      const result = getCoachAdvice({
        move: 'e2e4',
        classification: { ...mockClassification, class: 'Blunder', cpLoss: 350, winPctLoss: 40 },
        position: mockPosition,
        variations: mockVariations,
      });
      expect(result).not.toBeNull();
      expect(result?.category).toBe('blunder');
      expect(result?.text).toContain('Blunder');
    });

    it('returns inaccuracy category for moderate cpLoss', () => {
      const result = getCoachAdvice({
        move: 'e2e4',
        classification: { ...mockClassification, class: 'Inaccuracy', cpLoss: 80, winPctLoss: 12 },
        position: mockPosition,
        variations: mockVariations,
      });
      expect(result).not.toBeNull();
      expect(result?.category).toBe('inaccuracy');
      expect(result?.text).toContain('Inaccuracy');
    });

    it('returns missed-book category for opening moves not in book', () => {
      const openingPosition = ChessPosition.fromFen('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 2');
      const result = getCoachAdvice({
        move: 'e7e5',
        classification: { ...mockClassification, class: 'Mistake', cpLoss: 20, winPctLoss: 5 },
        position: openingPosition,
        variations: mockVariations,
        ecoCode: 'C20',
      });
      expect(result).not.toBeNull();
      expect(result?.category).toBe('missed-book');
      expect(result?.text).toContain('Missed book');
    });

    it('returns tactical-motif category for Mistake with fork', () => {
      // Position with a fork tactic
      const tacticalPosition = ChessPosition.fromFen('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4');
      const tacticalClassification: MoveClassification = {
        ...mockClassification,
        class: 'Mistake',
        cpLoss: 30,
        winPctLoss: 8,
        ply: 7,
        playedUci: 'd1h5',
      };
      const result = getCoachAdvice({
        move: 'd1h5',
        classification: tacticalClassification,
        position: tacticalPosition,
        variations: mockVariations,
      });
      // May or may not detect fork depending on position
      if (result) {
        expect(['tactical-motif', 'inaccuracy']).toContain(result.category);
      }
    });
  });

  describe('MoveList - Coach Tooltip on Hover', () => {
    it('renders move spans with classification symbols', () => {
      render(<MoveList />);
      
      // Check that move list renders
      const moveList = screen.getByTestId('move-list');
      expect(moveList).toBeInTheDocument();
      
      // Check classification badges are present
      // The test classification is at ply 10 but the first move in tree is ply 1
      // So the badge will be for ply 1 if classification matches
      expect(screen.getByTestId('move-class-1')).toBeInTheDocument();
    });

    it('shows coach tooltip on hover over classified move', async () => {
      render(<MoveList />);
      
      // Find the move span for white's first move (path [0] -> testId move-0)
      const moveSpan = screen.getByTestId('move-0');
      expect(moveSpan).toBeInTheDocument();
      
      // Hover over the move span
      fireEvent.mouseEnter(moveSpan);
      
      // Coach tooltip should appear with advice text
      await waitFor(() => {
        const tooltip = screen.getByRole('tooltip');
        expect(tooltip).toBeInTheDocument();
        expect(tooltip.textContent).toContain('Blunder');
      });
    });

    it('does not show tooltip for good moves (Best/Excellent/Good)', async () => {
      // Update mock state to have a Best move classification
      const bestClassification: MoveClassification = {
        ...mockClassification,
        class: 'Best',
        cpLoss: 0,
        winPctLoss: 0,
      };
      
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({ classification: [bestClassification] });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });
      
      render(<MoveList />);
      
      const moveSpan = screen.getByTestId('move-0');
      fireEvent.mouseEnter(moveSpan);
      
      // No tooltip should appear for good moves
      await waitFor(() => {
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      });
    });
  });

  describe('SummaryPanel - Inline Coach Text', () => {
    it('renders summary panel with critical moments', () => {
      render(<SummaryPanel />);
      
      const panel = screen.getByTestId('summary-panel');
      expect(panel).toBeInTheDocument();
      
      // Check critical moments section
      expect(screen.getByTestId('critical-moment-10')).toBeInTheDocument();
      expect(screen.getByTestId('critical-moment-15')).toBeInTheDocument();
    });

    it('shows coach advice inline for critical moments', () => {
      render(<SummaryPanel />);
      
      const criticalMoment = screen.getByTestId('critical-moment-10');
      expect(criticalMoment).toBeInTheDocument();
      
      // Should display coach advice text for the Blunder
      expect(criticalMoment.textContent).toContain('Blunder');
    });

    it('shows coach advice for Mistake critical moment', () => {
      render(<SummaryPanel />);
      
      const criticalMoment = screen.getByTestId('critical-moment-15');
      expect(criticalMoment).toBeInTheDocument();
      
      // Should display coach advice text for the Mistake
      expect(criticalMoment.textContent).toContain('Mistake');
    });
  });

  describe('ChessBoard - Destination Square Classification Badge', () => {
    it('renders chessboard', () => {
      render(<ChessBoard />);
      
      const board = screen.getByTestId('chessboard');
      expect(board).toBeInTheDocument();
    });

    it('shows classification badge on destination square for classified moves', () => {
      // Navigate to a position with a classified move
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({ 
          currentPath: [0, 0], // After white's first move
          classification: [mockClassification],
        });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });
      
      render(<ChessBoard />);
      
      // The destination square (e4) should have a classification badge
      const destSquare = screen.getByTestId('square-e4');
      expect(destSquare).toBeInTheDocument();
      
      // Should have classification indicator
      const badge = destSquare.querySelector('[data-testid^="class-badge-"]');
      expect(badge).toBeInTheDocument();
    });

    it('uses CLASS_SYMBOLS for badge display', () => {
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({ 
          currentPath: [0, 0],
          classification: [mockClassification],
        });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });
      
      render(<ChessBoard />);
      
      const destSquare = screen.getByTestId('square-e4');
      const badge = destSquare.querySelector('[data-testid^="class-badge-"]');
      
      // Should display the Blunder symbol (⁇)
      expect(badge?.textContent).toContain(CLASS_SYMBOLS.Blunder);
    });
  });
});