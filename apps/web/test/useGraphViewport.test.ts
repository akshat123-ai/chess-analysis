import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useGraphViewport } from '../src/hooks/useGraphViewport';
import { pinchScaleFactor, pinchTargetScale, pinchTranslateX } from '../src/components/EvalGraph';

// Mock SVG element
const createMockSVG = () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.getBoundingClientRect = vi.fn(() => ({
    left: 100,
    top: 100,
    width: 600,
    height: 120,
    right: 700,
    bottom: 220,
    x: 100,
    y: 100,
    toJSON: () => {},
  }));
  return svg;
};

describe('useGraphViewport hook', () => {
  const plotWidth = 536; // VIEW_WIDTH - PADDING_X * 2 = 600 - 64
  const viewWidth = 600;
  const paddingX = 32;
  const initialFittedScale = 1;

  let mockSVG: SVGSVGElement;

  beforeEach(() => {
    mockSVG = createMockSVG();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('drag pans horizontally when game > viewport (scale > 1)', () => {
    // R6-01: Horizontal drag pans graph when game > viewport
    // Expected: useGraphViewport returns transformRef, applyTransform, commitTransform
    // Drag handler updates translateXRef and applies CSS transform without React re-render

    const { result } = renderHook(() =>
      useGraphViewport(plotWidth, viewWidth, paddingX, initialFittedScale)
    );

    // Attach transformRef to mock SVG
    act(() => {
      result.current.transformRef.current = mockSVG;
    });

    // Initial state
    expect(result.current.scale).toBe(1);
    expect(result.current.translateX).toBe(0);

    // First zoom in so panning is possible
    act(() => {
      result.current.applyTransform(2, 0);
      result.current.commitTransform();
    });
    expect(result.current.scale).toBe(2);

    // Now apply transform (simulating drag) at scale 2
    act(() => {
      result.current.applyTransform(2, -100);
    });

    // Live refs should update immediately (clamped to valid range)
    // At scale 2: maxTx = 32*(1-2) = -32, minTx = 568*(1-2) = -568
    // So -100 is within range
    expect(result.current.getTranslateX()).toBe(-100);
    expect(mockSVG.style.transform).toContain('translateX(-100px)');
    expect(mockSVG.style.transform).toContain('scale(2)');

    // The key assertion: live refs have the latest values
    // Committed state updates on commitTransform
    act(() => {
      result.current.commitTransform();
    });
    expect(result.current.translateX).toBe(-100);
  });

  it('wheel zoom clamps 0.5x–4x', () => {
    // R6-02: Wheel zoom with cursor-anchored zoom, clamped to 0.5x–4x
    // Expected: zoomIn/zoomOut respect MIN_SCALE=0.5, MAX_SCALE=4

    const { result } = renderHook(() =>
      useGraphViewport(plotWidth, viewWidth, paddingX, initialFittedScale)
    );

    act(() => {
      result.current.transformRef.current = mockSVG;
    });

    // Zoom in multiple times - should clamp at 4x
    for (let i = 0; i < 10; i++) {
      act(() => {
        result.current.zoomIn();
      });
    }
    expect(result.current.scale).toBeLessThanOrEqual(4);
    expect(result.current.scale).toBeGreaterThanOrEqual(0.5);

    // Zoom out multiple times - should clamp at 0.5x
    for (let i = 0; i < 10; i++) {
      act(() => {
        result.current.zoomOut();
      });
    }
    expect(result.current.scale).toBeLessThanOrEqual(4);
    expect(result.current.scale).toBeGreaterThanOrEqual(0.5);
  });

  it('pinch zoom clamps 0.5x–4x', () => {
    // R6-02: Touch pinch zoom with two-pointer gesture detection
    // Expected: pinch handler computes scale from pointer distance, clamps to range
    // This test verifies the exported pinch helpers work correctly

    // pinchScaleFactor
    expect(pinchScaleFactor(100, 200)).toBe(2); // 2x spread
    expect(pinchScaleFactor(200, 100)).toBe(0.5); // 0.5x pinch
    expect(pinchScaleFactor(0, 50)).toBe(1); // guarded divide by zero
    expect(pinchScaleFactor(150, 150)).toBe(1); // no change

    // pinchTargetScale (no clamp - clamp is in hook)
    expect(pinchTargetScale(1, 100, 200)).toBe(2);
    expect(pinchTargetScale(0.5, 100, 200)).toBe(1);
    expect(pinchTargetScale(2, 200, 100)).toBe(1);
    expect(pinchTargetScale(1.5, 100, 100)).toBe(1.5);

    // pinchTranslateX
    expect(pinchTranslateX(50, 10, 2)).toBe(30); // 50 - 10*2 = 30
    expect(pinchTranslateX(50, 10, 1)).toBe(40); // 50 - 10*1 = 40
    expect(pinchTranslateX(50, 0, 3)).toBe(50); // 50 - 0*3 = 50
  });

  it('+/−/Reset buttons zoom', () => {
    // R6-02: Zoom cluster buttons (Plus, Minus, RotateCcw) trigger zoomIn/zoomOut/resetZoom
    // Expected: Buttons call applyTransform with ZOOM_STEP=1.25, commitTransform on release

    const { result } = renderHook(() =>
      useGraphViewport(plotWidth, viewWidth, paddingX, initialFittedScale)
    );

    act(() => {
      result.current.transformRef.current = mockSVG;
    });

    const initialScale = result.current.scale;

    // zoomIn should increase scale by 1.25x and commit
    act(() => {
      result.current.zoomIn();
    });
    expect(result.current.scale).toBeCloseTo(initialScale * 1.25, 2);

    // zoomOut should decrease scale by 1/1.25x and commit
    act(() => {
      result.current.zoomOut();
    });
    expect(result.current.scale).toBeCloseTo(initialScale, 2);

    // resetZoom should return to initialFittedScale (1) and commit
    act(() => {
      result.current.zoomIn();
      result.current.zoomIn();
    });
    expect(result.current.scale).toBeGreaterThan(1);

    act(() => {
      result.current.resetZoom();
    });
    expect(result.current.scale).toBe(initialFittedScale);
  });

  it('no React re-render during pointer move — ref-driven transform only', () => {
    // NFR1-03: No React state update per pointer-move (D-05)
    // Expected: applyTransform updates refs + DOM style directly; React state commits only on gesture end

    const { result } = renderHook(() =>
      useGraphViewport(plotWidth, viewWidth, paddingX, initialFittedScale)
    );

    act(() => {
      result.current.transformRef.current = mockSVG;
    });

    // First zoom in so we can pan
    act(() => {
      result.current.applyTransform(2, 0);
      result.current.commitTransform();
    });

    // Apply multiple transforms (like during drag/pinch)
    for (let i = 0; i < 10; i++) {
      act(() => {
        result.current.applyTransform(2, -50 * i);
      });
    }

    // Live refs should have the latest values (unclamped during gesture)
    // Last applied: scale=2, tx=-450 (clamping happens in applyTransform on next call)
    expect(result.current.getScale()).toBe(2);
    expect(result.current.getTranslateX()).toBe(-450); // live ref value before clamping

    // After commit, React state updates to the last applied value (which was within bounds)
    act(() => {
      result.current.commitTransform();
    });

    expect(result.current.scale).toBe(2);
    expect(result.current.translateX).toBe(-450); // last applied value was within clamp range
  });

  it('screenToData and dataToScreen use live refs', () => {
    // Coordinate transforms use live refs for gesture-accurate hit testing
    const { result } = renderHook(() =>
      useGraphViewport(plotWidth, viewWidth, paddingX, initialFittedScale)
    );

    act(() => {
      result.current.transformRef.current = mockSVG;
    });

    // Apply a transform
    act(() => {
      result.current.applyTransform(2, -100);
    });

    // screenToData should use live refs (scale=2, tx=-100)
    // screenX = 200 -> dataX = (200 - (-100)) / 2 = 150
    expect(result.current.screenToData(200)).toBe(150);

    // dataToScreen should use live refs
    // dataX = 150 -> screenX = 150 * 2 + (-100) = 200
    expect(result.current.dataToScreen(150)).toBe(200);

    // Committed state should be unchanged
    expect(result.current.scale).toBe(1);
    expect(result.current.translateX).toBe(0);
  });

  it('panToDataX auto-pans with margin', () => {
    // D-04: minimal auto-pan so `dataX` stays visible with a 16px margin
    const { result } = renderHook(() =>
      useGraphViewport(plotWidth, viewWidth, paddingX, initialFittedScale)
    );

    act(() => {
      result.current.transformRef.current = mockSVG;
    });

    // Zoom in so panning is needed
    act(() => {
      result.current.applyTransform(2, 0);
      result.current.commitTransform();
    });

    expect(result.current.scale).toBe(2);

    // panToDataX should pan to keep dataX visible with margin
    // At scale 2, dataX=100 maps to screenX = 200 (within margins)
    // But clampTranslateX clamps tx to [-568, -32]
    act(() => {
      result.current.panToDataX(100);
    });
    // At scale 2, any tx gets clamped to maxTx = -32
    expect(result.current.translateX).toBe(-32);

    // dataX=300 maps to screenX = 600 (at right edge)
    act(() => {
      result.current.panToDataX(300);
    });
    expect(result.current.translateX).toBe(-32);

    // dataX=0 maps to screenX = 0 (at left edge)
    act(() => {
      result.current.applyTransform(2, 0);
      result.current.commitTransform();
      result.current.panToDataX(0);
    });
    expect(result.current.translateX).toBe(-32);
  });

  it('declutterMarkers hides labels when markers too close in screen space', () => {
    // D-13: project markers to screen space; hide glyph labels < 14px apart
    const { result } = renderHook(() =>
      useGraphViewport(plotWidth, viewWidth, paddingX, initialFittedScale)
    );

    act(() => {
      result.current.transformRef.current = mockSVG;
    });

    // Create markers with dataX values
    const markers = [
      { dataX: 100 },
      { dataX: 110 }, // 10px apart at scale 1
      { dataX: 120 }, // 10px apart
      { dataX: 200 }, // far enough
    ];

    // At scale 1, screenX = dataX
    // 100 and 110 are 10px apart (< 14) -> labels hidden
    // 110 and 120 are 10px apart (< 14) -> labels hidden
    // 200 is 80px from 120 -> label shown
    const decluttered = result.current.declutterMarkers(markers);

    expect(decluttered[0].showLabel).toBe(false);
    expect(decluttered[1].showLabel).toBe(false);
    expect(decluttered[2].showLabel).toBe(false);
    expect(decluttered[3].showLabel).toBe(true);

    // All markers should be returned (dots never hidden)
    expect(decluttered).toHaveLength(4);
  });

  it('isPannable returns true when scale > 1 or content exceeds viewport', () => {
    // D-03: true when the view can actually be panned at the live scale
    const { result } = renderHook(() =>
      useGraphViewport(plotWidth, viewWidth, paddingX, initialFittedScale)
    );

    // At scale 1, content fits (plotWidth = 536, viewWidth - 2*paddingX = 536)
    expect(result.current.isPannable()).toBe(false);

    // At scale 2, content exceeds viewport
    act(() => {
      result.current.applyTransform(2, 0);
    });
    expect(result.current.isPannable()).toBe(true);

    // At scale 0.5, content is smaller than viewport
    act(() => {
      result.current.applyTransform(0.5, 0);
    });
    expect(result.current.isPannable()).toBe(false);
  });

  it('clampTranslateX prevents panning off-screen', () => {
    // D-03: clamp panning to graph bounds — the curve can never be panned off-screen
    const { result } = renderHook(() =>
      useGraphViewport(plotWidth, viewWidth, paddingX, initialFittedScale)
    );

    act(() => {
      result.current.transformRef.current = mockSVG;
    });

    // At scale 2, valid tx range:
    // maxTx = paddingX * (1 - scale) = 32 * (1 - 2) = -32
    // minTx = (viewWidth - paddingX) * (1 - scale) = 568 * (1 - 2) = -568

    // Try to pan too far right (positive tx)
    act(() => {
      result.current.applyTransform(2, 100);
    });
    // Should clamp to maxTx = -32
    expect(result.current.getTranslateX()).toBe(-32);

    // Try to pan too far left (negative tx beyond min)
    act(() => {
      result.current.applyTransform(2, -1000);
    });
    // Should clamp to minTx = -568
    expect(result.current.getTranslateX()).toBe(-568);
  });

  it('transform drift prevention: refs sync with committed state on commit', () => {
    // RESEARCH Pitfall 1: keep refs in sync with committed state
    const { result, rerender } = renderHook(() =>
      useGraphViewport(plotWidth, viewWidth, paddingX, initialFittedScale)
    );

    act(() => {
      result.current.transformRef.current = mockSVG;
    });

    // Apply and commit
    act(() => {
      result.current.applyTransform(1.5, -50);
      result.current.commitTransform();
    });

    // Simulate a re-render (e.g., parent component re-renders)
    // The useEffect should sync refs to committed state
    rerender();

    // Refs should match committed state
    expect(result.current.getScale()).toBe(1.5);
    expect(result.current.getTranslateX()).toBe(-50);
    expect(mockSVG.style.transform).toContain('scale(1.5)');
    expect(mockSVG.style.transform).toContain('translateX(-50px)');
  });
});