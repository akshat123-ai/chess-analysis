import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { useChessStore } from '../src/store/chessStore';
import { DrillBoard } from '../src/features/drill/DrillBoard';
import { DrillFeedback } from '../src/features/drill/DrillFeedback';
import { DrillMode } from '../src/features/drill/DrillMode';
import { judgeDrillMove, DrillResult, ChessPosition, MoveClassification, AnalysisVariation, CoachOutput } from '@chess/core';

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

// Set up global mocks
vi.stubGlobal('Audio', MockAudio);
vi.stubGlobal('AudioContext', MockAudioContext);
vi.stubGlobal('webkitAudioContext', MockAudioContext);

describe('Retry Mistake Drill Mode', () => {
  const mockClassification: MoveClassification = {
    ply: 10,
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

  // Create a full mock store state for when selector is not provided
  const createMockState = (overrides = {}) => ({
    drill: {
      active: false,
      fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      bestMoveUci: 'd2d4',
      classification: mockClassification,
      attempt: 1,
      status: 'idle' as const,
      hintSquare: null,
      coachAdvice: undefined,
      enterDrill: vi.fn(),
      submitMove: vi.fn(),
      requestHint: vi.fn(() => 'd2'),
      showSolution: vi.fn(),
      playOut: vi.fn(),
      exitDrill: vi.fn(),
    },
    flipped: false,
    pieceSet: 'cburnett' as const,
    tree: { root: { fenBefore: '', fenAfter: '', move: null, children: [] } },
    currentPath: [],
    evaluationsByFen: {},
    legalMoves: [],
    previewPath: null,
    previewFen: null,
    showBestMoveArrow: true,
    showPlayedMoveArrow: true,
    goToPath: vi.fn(),
    makeMove: vi.fn(),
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
    
    // Reset mocks
    mockPlay.mockClear();
    mockPause.mockClear();
    mockCreateOscillator.mockClear();
    mockCreateGain.mockClear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('judgeDrillMove (core)', () => {
    it('returns solved=true for Best move', () => {
      const result = judgeDrillMove({
        userMove: 'd2d4',
        bestMove: 'd2d4',
        variations: mockVariations,
        classification: { ...mockClassification, class: 'Best', cpLoss: 0, winPctLoss: 0 },
        position: mockPosition,
      });
      expect(result.solved).toBe(true);
      expect(result.cpLoss).toBe(0);
      expect(result.winPercentDrop).toBe(0);
    });

    it('returns solved=true for Excellent move', () => {
      const result = judgeDrillMove({
        userMove: 'd2d4',
        bestMove: 'd2d4',
        variations: mockVariations,
        classification: { ...mockClassification, class: 'Excellent', cpLoss: 1, winPctLoss: 1 },
        position: mockPosition,
      });
      expect(result.solved).toBe(true);
    });

    it('returns solved=true for Good move', () => {
      const result = judgeDrillMove({
        userMove: 'd2d4',
        bestMove: 'd2d4',
        variations: mockVariations,
        classification: { ...mockClassification, class: 'Good', cpLoss: 3, winPctLoss: 2 },
        position: mockPosition,
      });
      expect(result.solved).toBe(true);
    });

    it('returns solved=true when cpLoss <= 30', () => {
      const result = judgeDrillMove({
        userMove: 'e2e4',
        bestMove: 'd2d4',
        variations: mockVariations,
        classification: { ...mockClassification, class: 'Inaccuracy', cpLoss: 25, winPctLoss: 8 },
        position: mockPosition,
      });
      expect(result.solved).toBe(true);
      expect(result.cpLoss).toBe(25);
    });

    it('returns solved=true when winPercentDrop <= 5', () => {
      const result = judgeDrillMove({
        userMove: 'e2e4',
        bestMove: 'd2d4',
        variations: mockVariations,
        classification: { ...mockClassification, class: 'Inaccuracy', cpLoss: 50, winPctLoss: 3 },
        position: mockPosition,
      });
      expect(result.solved).toBe(true);
      expect(result.winPercentDrop).toBe(3);
    });

    it('returns solved=false for Blunder with high cpLoss', () => {
      const result = judgeDrillMove({
        userMove: 'e2e4',
        bestMove: 'd2d4',
        variations: mockVariations,
        classification: { ...mockClassification, class: 'Blunder', cpLoss: 150, winPctLoss: 40 },
        position: mockPosition,
      });
      expect(result.solved).toBe(false);
      expect(result.cpLoss).toBe(150);
      expect(result.winPercentDrop).toBe(40);
    });

    it('returns solved=false for Mistake with high cpLoss', () => {
      const result = judgeDrillMove({
        userMove: 'e2e4',
        bestMove: 'd2d4',
        variations: mockVariations,
        classification: { ...mockClassification, class: 'Mistake', cpLoss: 100, winPctLoss: 15 },
        position: mockPosition,
      });
      expect(result.solved).toBe(false);
    });

    it('includes coachAdvice in result', () => {
      const result = judgeDrillMove({
        userMove: 'e2e4',
        bestMove: 'd2d4',
        variations: mockVariations,
        classification: mockClassification,
        position: mockPosition,
      });
      expect(result.coachAdvice).toBeDefined();
      expect(result.coachAdvice?.category).toBe('blunder');
    });
  });

  describe('DrillBoard', () => {
    it('renders nothing when drill is not active', () => {
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({ drill: { ...createMockState().drill, active: false } });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });

      render(<DrillBoard />);
      expect(screen.queryByTestId('drill-board')).not.toBeInTheDocument();
    });

    it('renders board when drill is active', () => {
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({
          drill: { 
            ...createMockState().drill, 
            active: true, 
            fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 
            bestMoveUci: 'd2d4', 
            classification: mockClassification, 
            attempt: 1, 
            status: 'solving' as const, 
            hintSquare: null,
            enterDrill: vi.fn(),
            submitMove: vi.fn(),
            requestHint: vi.fn(() => 'd2'),
            showSolution: vi.fn(),
            playOut: vi.fn(),
            exitDrill: vi.fn()
          }
        });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });

      render(<DrillBoard />);
      // Should render 64 squares - each has testid like "chess-square-a8"
      const squares = screen.getAllByTestId(/chess-square-/);
      expect(squares.length).toBe(64);
    });

    it('highlights hint square when provided', () => {
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({
          drill: { 
            ...createMockState().drill, 
            active: true, 
            fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 
            bestMoveUci: 'd2d4', 
            classification: mockClassification, 
            attempt: 2, 
            status: 'failed' as const, 
            hintSquare: 'd2',
            enterDrill: vi.fn(),
            submitMove: vi.fn(),
            requestHint: vi.fn(() => 'd2'),
            showSolution: vi.fn(),
            playOut: vi.fn(),
            exitDrill: vi.fn()
          }
        });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });

      render(<DrillBoard />);
      const hintSquare = screen.getByTestId('chess-square-d2');
      expect(hintSquare).toHaveStyle({ boxShadow: 'inset 0 0 0 3px var(--accent)' });
    });
  });

  describe('DrillFeedback', () => {
    it('renders nothing when drill is not active', () => {
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({ drill: { ...createMockState().drill, active: false } });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });

      render(<DrillFeedback />);
      expect(screen.queryByText('Solved!')).not.toBeInTheDocument();
      expect(screen.queryByText('Try again')).not.toBeInTheDocument();
    });

    it('shows "Solved!" when status is solved', () => {
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({
          drill: { 
            ...createMockState().drill, 
            active: true, 
            fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 
            bestMoveUci: 'd2d4', 
            classification: { ...mockClassification, class: 'Best', cpLoss: 0, winPctLoss: 0 }, 
            attempt: 1, 
            status: 'solved' as const, 
            hintSquare: null, 
            coachAdvice: undefined,
            enterDrill: vi.fn(),
            submitMove: vi.fn(),
            requestHint: vi.fn(),
            showSolution: vi.fn(),
            playOut: vi.fn(),
            exitDrill: vi.fn()
          }
        });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });

      render(<DrillFeedback />);
      expect(screen.getByText('Solved!')).toBeInTheDocument();
      expect(screen.getByText('Attempt 1')).toBeInTheDocument();
    });

    it('shows "Try again" with cpLoss when failed', () => {
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({
          drill: { 
            ...createMockState().drill, 
            active: true, 
            fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 
            bestMoveUci: 'd2d4', 
            classification: { ...mockClassification, class: 'Blunder', cpLoss: 150, winPctLoss: 40 }, 
            attempt: 2, 
            status: 'failed' as const, 
            hintSquare: null, 
            coachAdvice: { category: 'blunder', text: 'Blunder — best was d2d4', refutation: 'Engine suggests d2d4' },
            enterDrill: vi.fn(),
            submitMove: vi.fn(),
            requestHint: vi.fn(() => 'd2'),
            showSolution: vi.fn(),
            playOut: vi.fn(),
            exitDrill: vi.fn()
          }
        });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });

      render(<DrillFeedback />);
      expect(screen.getByText('Try again')).toBeInTheDocument();
      expect(screen.getByText('Attempt 2')).toBeInTheDocument();
      expect(screen.getByText('That move loses 150cp / 40% vs best.')).toBeInTheDocument();
      expect(screen.getByText('Blunder — best was d2d4')).toBeInTheDocument();
    });

    it('shows Hint button after first failure', () => {
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({
          drill: { 
            ...createMockState().drill, 
            active: true, 
            fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 
            bestMoveUci: 'd2d4', 
            classification: mockClassification, 
            attempt: 2, 
            status: 'failed' as const, 
            hintSquare: null, 
            coachAdvice: { category: 'blunder', text: 'Blunder — best was d2d4' },
            enterDrill: vi.fn(),
            submitMove: vi.fn(),
            requestHint: vi.fn(() => 'd2'),
            showSolution: vi.fn(),
            playOut: vi.fn(),
            exitDrill: vi.fn()
          }
        });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });

      render(<DrillFeedback />);
      expect(screen.getByText('Hint')).toBeInTheDocument();
      expect(screen.getByText('Show Solution')).toBeInTheDocument();
    });

    it('shows Play Out and Exit buttons', () => {
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({
          drill: { 
            ...createMockState().drill, 
            active: true, 
            fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 
            bestMoveUci: 'd2d4', 
            classification: mockClassification, 
            attempt: 1, 
            status: 'solving' as const, 
            hintSquare: null, 
            coachAdvice: undefined,
            enterDrill: vi.fn(),
            submitMove: vi.fn(),
            requestHint: vi.fn(),
            showSolution: vi.fn(),
            playOut: vi.fn(),
            exitDrill: vi.fn()
          }
        });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });

      render(<DrillFeedback />);
      expect(screen.getByText('Play Out')).toBeInTheDocument();
      expect(screen.getByText('Exit')).toBeInTheDocument();
    });
  });

  describe('DrillMode', () => {
    it('renders nothing when drill is not active', () => {
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({
          drill: { ...createMockState().drill, active: false },
          tree: { root: { fenBefore: '', fenAfter: '', move: null, children: [] } },
          currentPath: [],
          evaluationsByFen: {},
        });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });

      render(<DrillMode />);
      expect(screen.queryByText('Retry Mistake')).not.toBeInTheDocument();
    });

    it('renders drill mode when active', () => {
      mockUseChessStore.mockImplementation((selector?: any) => {
        const state = createMockState({
          drill: { 
            ...createMockState().drill, 
            active: true, 
            fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 
            bestMoveUci: 'd2d4', 
            classification: mockClassification, 
            attempt: 1, 
            status: 'solving' as const, 
            hintSquare: null,
            enterDrill: vi.fn(),
            submitMove: vi.fn(),
            requestHint: vi.fn(),
            showSolution: vi.fn(),
            playOut: vi.fn(),
            exitDrill: vi.fn()
          },
          tree: { root: { fenBefore: '', fenAfter: '', move: null, children: [] } },
          currentPath: [],
          evaluationsByFen: {
            'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1': {
              variations: mockVariations,
            },
          },
        });
        if (typeof selector === 'function') {
          return selector(state);
        }
        return state;
      });

      render(<DrillMode />);
      expect(screen.getByText('Retry Mistake')).toBeInTheDocument();
      // Position shows FEN
      expect(screen.getByText(/Position: rnbqkbnr\/pppppppp\/8\/8\/8\/8\/PPPPPPPP\/RNBQKBNR w KQkq - 0 1/)).toBeInTheDocument();
      // Classification - combined text "Classification: Blunder"
      expect(screen.getByText(/Classification: Blunder/)).toBeInTheDocument();
      // Best move
      expect(screen.getByText(/Best Move: d2d4/)).toBeInTheDocument();
    });
  });
});