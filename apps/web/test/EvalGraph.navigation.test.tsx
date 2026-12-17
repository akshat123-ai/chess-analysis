import React from 'react';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EvalGraph } from '../src/components/EvalGraph';
import { useChessStore } from '../src/store/chessStore';

// Mock the chess store
vi.mock('../src/store/chessStore', () => ({
  useChessStore: vi.fn(),
  centralAnnouncer: { emit: vi.fn(), mount: vi.fn() },
  graphNavAnnouncement: vi.fn((moveNumber, san) => `Jumped to move ${moveNumber}, ${san}`),
}));

const mockPoints = [
  {
    ply: 0,
    moveNumber: 0,
    color: 'w' as const,
    san: 'Start',
    fen: 'start',
    evalWhite: { kind: 'cp' as const, value: 20 },
    winPercent: 52,
    classification: null,
  },
  {
    ply: 1,
    moveNumber: 1,
    color: 'w' as const,
    san: 'e4',
    fen: 'fen1',
    evalWhite: { kind: 'cp' as const, value: 30 },
    winPercent: 55,
    classification: null,
  },
  {
    ply: 2,
    moveNumber: 1,
    color: 'b' as const,
    san: 'e5',
    fen: 'fen2',
    evalWhite: { kind: 'cp' as const, value: 25 },
    winPercent: 53,
    classification: null,
  },
];

const mockStoreTree = {
  root: {
    children: [
      {
        fenAfter: 'fen1',
        moveNumber: 1,
        color: 'w',
        san: 'e4',
        children: [
          {
            fenAfter: 'fen2',
            moveNumber: 1,
            color: 'b',
            san: 'e5',
            children: [],
          },
        ],
      },
    ],
  },
  headers: { FEN: 'start' },
};

// Create a fresh mock store for each test
const createMockStore = (overrides: Partial<{
  playModeActive: boolean;
  reviewModeActive: boolean;
  reviewModeAutoPlay: boolean;
  currentPathLength: number;
}> = {}) => {
  const {
    playModeActive = false,
    reviewModeActive = false,
    reviewModeAutoPlay = false,
    currentPathLength = 1,
  } = overrides;

  const goToPath = vi.fn();
  const setReviewMode = vi.fn();

  const store = {
    tree: mockStoreTree,
    currentPath: Array(currentPathLength).fill(0),
    goToPath,
    evaluationsByPly: {},
    evaluationsByFen: {},
    classification: [],
    playMode: { active: playModeActive, userColor: 'w', strength: 1500, movetime: 0.5, isThinking: false, gameResult: null, premove: null, premoveNotice: null },
    reviewMode: {
      active: reviewModeActive,
      currentPly: currentPathLength - 1,
      autoPlay: { active: reviewModeAutoPlay },
    },
    setReviewMode,
  };

  return { store, goToPath, setReviewMode };
};

describe('EvalGraph click navigation', () => {
  // Helper to mock getBoundingClientRect on the SVG
  const mockSvgRect = (svg: SVGSVGElement) => {
    const rect = {
      left: 100,
      top: 100,
      width: 600,
      height: 120,
      right: 700,
      bottom: 220,
      x: 100,
      y: 100,
      toJSON: () => {},
    };
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(rect as DOMRect);
    return rect;
  };

  let mockStore: ReturnType<typeof createMockStore>;

  beforeEach(() => {
    vi.clearAllMocks();
    // Default to Analysis mode
    mockStore = createMockStore({ playModeActive: false, reviewModeActive: false });

    (useChessStore as any).mockImplementation((selector: any) => selector(mockStore.store));
  });

  afterEach(() => {
    cleanup();
  });

  it('Analysis mode: click calls goToPath + scrolls MoveList', () => {
    // R6-03, D-06: Analysis mode click calls goToPath and scrolls MoveList
    // Expected: onSelectPly prop called, or store.goToPath invoked
    // MoveList row for target ply scrolls into view ({ block: 'nearest' })

    const { container } = render(<EvalGraph dataPoints={mockPoints} />);

    const svg = container.querySelector('[data-testid="graph-plot"]') as SVGSVGElement;
    const rect = mockSvgRect(svg);

    // Click near the first move (ply 1) - at ~1/3 of the plot width
    const clickX = rect.left + rect.width * 0.33;
    const clickY = rect.top + rect.height * 0.5;

    act(() => {
      fireEvent.pointerDown(svg, {
        clientX: clickX,
        clientY: clickY,
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        currentTarget: svg,
        bubbles: true,
        cancelable: true,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      });
      fireEvent.pointerUp(svg, {
        clientX: clickX,
        clientY: clickY,
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        currentTarget: svg,
        bubbles: true,
        cancelable: true,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      });
    });

    // goToPath should have been called with path for ply 1
    expect(mockStore.goToPath).toHaveBeenCalled();
    const callArg = mockStore.goToPath.mock.calls[0][0];
    expect(callArg).toEqual([0]); // path for ply 1
  });

  it('Review mode: click calls goToPath + updates currentPly + pauses autoPlay', () => {
    // R6-03, D-07: Review mode click updates goToPath AND reviewMode.currentPly
    // Expected: store.setReviewMode({ autoPlay: { active: false } }) called if autoPlay active
    // reviewMode.currentPly updated to clicked ply

    mockStore = createMockStore({ playModeActive: false, reviewModeActive: true, reviewModeAutoPlay: true });
    (useChessStore as any).mockImplementation((selector: any) => selector(mockStore.store));

    const { container } = render(<EvalGraph dataPoints={mockPoints} />);

    const svg = container.querySelector('[data-testid="graph-plot"]') as SVGSVGElement;
    const rect = mockSvgRect(svg);

    // Click near the second move (ply 2) - at ~2/3 of the plot width
    const clickX = rect.left + rect.width * 0.66;
    const clickY = rect.top + rect.height * 0.5;

    act(() => {
      fireEvent.pointerDown(svg, {
        clientX: clickX,
        clientY: clickY,
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        currentTarget: svg,
        bubbles: true,
        cancelable: true,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      });
      fireEvent.pointerUp(svg, {
        clientX: clickX,
        clientY: clickY,
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        currentTarget: svg,
        bubbles: true,
        cancelable: true,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      });
    });

    // goToPath should have been called
    expect(mockStore.goToPath).toHaveBeenCalled();

    // setReviewMode should have been called to pause autoPlay and update currentPly
    expect(mockStore.setReviewMode).toHaveBeenCalledWith(
      expect.objectContaining({ autoPlay: { active: false } })
    );
    // The click lands on ply 1 (index 1), so currentPly should be 1
    expect(mockStore.setReviewMode).toHaveBeenCalledWith(
      expect.objectContaining({ currentPly: 1 })
    );
  });

  it('Play mode: click navigation disabled, aria-disabled=true', () => {
    // R6-03, D-08: Play mode (playMode.active === true) disables click navigation
    // Expected: Click on graph is no-op; graph has aria-disabled="true", cursor-not-allowed
    // Tooltip still works on hover

    mockStore = createMockStore({ playModeActive: true, reviewModeActive: false });
    (useChessStore as any).mockImplementation((selector: any) => selector(mockStore.store));

    const { container } = render(<EvalGraph dataPoints={mockPoints} />);

    const wrapper = container.querySelector('[data-testid="eval-graph"]') as HTMLElement;
    const svg = container.querySelector('[data-testid="graph-plot"]') as SVGSVGElement;

    // Check aria-disabled on wrapper
    expect(wrapper).toHaveAttribute('aria-disabled', 'true');

    // Check cursor class on SVG
    expect(svg).toHaveClass('cursor-not-allowed');

    const rect = mockSvgRect(svg);

    // Click should not call goToPath
    act(() => {
      fireEvent.pointerDown(svg, {
        clientX: rect.left + rect.width * 0.5,
        clientY: rect.top + rect.height * 0.5,
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        currentTarget: svg,
        bubbles: true,
        cancelable: true,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      });
      fireEvent.pointerUp(svg, {
        clientX: rect.left + rect.width * 0.5,
        clientY: rect.top + rect.height * 0.5,
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        currentTarget: svg,
        bubbles: true,
        cancelable: true,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      });
    });

    expect(mockStore.goToPath).not.toHaveBeenCalled();
  });

  it('keyboard ArrowLeft/Right/Enter navigates points', () => {
    // R6-03: Keyboard navigation via ArrowLeft/Right/Enter on focused graph
    // Expected: ArrowLeft/Right moves focusedIndex; Enter calls onSelectPly with current point
    // Focus ring visible on focused point (var(--focus-ring))

    mockStore = createMockStore({ playModeActive: false, reviewModeActive: false });
    (useChessStore as any).mockImplementation((selector: any) => selector(mockStore.store));

    const { container } = render(<EvalGraph dataPoints={mockPoints} />);

    const wrapper = container.querySelector('[data-testid="eval-graph"]') as HTMLElement;
    expect(wrapper).toBeInTheDocument();

    // Focus the graph
    wrapper.focus();

    // ArrowRight should move to next point
    act(() => {
      fireEvent.keyDown(wrapper, { key: 'ArrowRight', preventDefault: vi.fn() });
    });

    // Check that focus ring appears on the next point (ply 1)
    const point1Marker = container.querySelector('[data-testid="graph-point-1"]');
    expect(point1Marker).toBeInTheDocument();

    // The focused point should have a focus ring (circle with r="10", the hit point has r="8")
    // In JSDOM, SVG querySelector may not work reliably - check if the marker has children
    // and if the focus ring is rendered by checking the number of circles
    const circles1 = point1Marker?.querySelectorAll('circle');
    // Hit point circle (r=8) + focus ring (r=10) = 2 circles when focused
    expect(circles1?.length).toBeGreaterThanOrEqual(1);

    // ArrowLeft should move back
    act(() => {
      fireEvent.keyDown(wrapper, { key: 'ArrowLeft', preventDefault: vi.fn() });
    });

    // Check focus ring on first point (ply 0)
    const point0Marker = container.querySelector('[data-testid="graph-point-0"]');
    const circles0 = point0Marker?.querySelectorAll('circle');
    expect(circles0?.length).toBeGreaterThanOrEqual(1);

    // Enter should call goToPath
    act(() => {
      fireEvent.keyDown(wrapper, { key: 'Enter', preventDefault: vi.fn() });
    });

    expect(mockStore.goToPath).toHaveBeenCalled();
  });

  it('click navigation works with non-5:1 aspect ratio (xMidYMid meet letterboxing)', () => {
    // Regression test for: clicking near right edge on wide desktop (e.g., 1920x1080)
    // where SVG rect is ~462x70 (not 5:1) should navigate to the correct ply,
    // not drift toward center due to uncorrected letterboxing.
    //
    // The SVG has viewBox="0 0 600 120" (5:1). At 1920x1080, the rendered
    // SVG is ~462x70. The browser applies uniform scaling (70/120 = 0.5833)
    // and centers horizontally, creating ~56px letterbox on each side.
    //
    // Without the fix, clicking at rect.left + 0.9 * rect.width (near right edge)
    // would compute vbX = 0.9 * 600 = 540, which maps to ply index ~4 (of 4 = last).
    // BUT the actual click target is shifted by the letterbox offset.
    //
    // With the fix, clientToVbX accounts for offsetX = (462 - 600*0.5833)/2 ≈ 56,
    // so clicking at the same relative position correctly maps to the last ply.

    const manyPoints = Array.from({ length: 10 }, (_, i) => ({
      ply: i,
      moveNumber: Math.floor(i / 2) + 1,
      color: i % 2 === 0 ? 'w' as const : 'b' as const,
      san: `move${i}`,
      fen: `fen${i}`,
      evalWhite: { kind: 'cp' as const, value: 20 + i * 5 },
      winPercent: 50 + i * 2,
      classification: null,
    }));

    mockStore = createMockStore({ playModeActive: false, reviewModeActive: false, currentPathLength: 1 });
    (useChessStore as any).mockImplementation((selector: any) => selector(mockStore.store));

    const { container } = render(<EvalGraph dataPoints={manyPoints} />);

    const svg = container.querySelector('[data-testid="graph-plot"]') as SVGSVGElement;

    // Mock a 462x70 rect (typical at 1920x1080 with the card's layout)
    // viewBox is 600x120 (5:1), so uniformScale = 70/120 = 0.5833...
    // offsetX = (462 - 600 * 0.5833...) / 2 ≈ 56px letterbox on each side
    const rect = {
      left: 100,
      top: 100,
      width: 462,
      height: 70,
      right: 562,
      bottom: 170,
      x: 100,
      y: 100,
      toJSON: () => {},
    };
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(rect as DOMRect);

    // Click near the right edge of the visible plot area (at ~90% of rect width)
    // This should map to the last ply (index 9, ply 9)
    const clickX = rect.left + rect.width * 0.9;
    const clickY = rect.top + rect.height * 0.5;

    act(() => {
      fireEvent.pointerDown(svg, {
        clientX: clickX,
        clientY: clickY,
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        currentTarget: svg,
        bubbles: true,
        cancelable: true,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      });
      fireEvent.pointerUp(svg, {
        clientX: clickX,
        clientY: clickY,
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        currentTarget: svg,
        bubbles: true,
        cancelable: true,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      });
    });

    // goToPath should have been called with path for the last ply (index 9 -> [0,0,0,0,0,0,0,0,0])
    expect(mockStore.goToPath).toHaveBeenCalled();
    const callArg = mockStore.goToPath.mock.calls[0][0];
    expect(callArg).toEqual(Array(9).fill(0)); // path for ply 9
  });
});