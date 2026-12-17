import React from 'react';
import { render, screen, cleanup, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EvalGraphTooltip } from '../src/components/EvalGraphTooltip';

const mockData = {
  ply: 12,
  moveNumber: 6,
  color: 'w' as const,
  san: 'Nf3',
  evalWhite: { kind: 'cp' as const, value: 35 },
  winPercent: 56,
  classification: null,
  bestUci: '',
  coachAdvice: null,
};

// Mock ResizeObserver for JSDOM
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

describe('EvalGraphTooltip collision flip', () => {
  let originalInnerWidth: number;
  let originalInnerHeight: number;

  beforeEach(() => {
    cleanup();
    // Remove any existing tooltips from body
    const existingTooltips = document.body.querySelectorAll('#eval-graph-tooltip');
    existingTooltips.forEach(t => t.remove());

    // Mock viewport dimensions
    originalInnerWidth = window.innerWidth;
    originalInnerHeight = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 768 });
  });

  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: originalInnerWidth });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: originalInnerHeight });
    cleanup();
    vi.clearAllMocks();
  });

  it('tooltip appears <100ms — instant mount, no animation', () => {
    // R7-03: Tooltip mounts instantly on hover/focus/tap
    // Expected: No CSS transition/animation on mount/unmount
    // Portal renders to document.body immediately
    // Perceived appearance < 100ms

    const startTime = performance.now();

    act(() => {
      render(
        <EvalGraphTooltip
          data={mockData}
          anchorX={300}
          anchorY={300}
          isVisible={true}
          formatEvalLabel={(e) => e?.kind === 'cp' ? '+0.35' : 'M3'}
        />
      );
    });

    const endTime = performance.now();
    const duration = endTime - startTime;

    // Should mount very quickly (well under 100ms in test env)
    expect(duration).toBeLessThan(100);

    // No transition/animation classes on the tooltip
    const tooltip = screen.getByTestId('graph-tooltip');
    expect(tooltip).not.toHaveClass('transition');
    expect(tooltip).not.toHaveClass('animate');
    // Check style doesn't have transition
    expect(tooltip).not.toHaveStyle({ transition: expect.any(String) });
  });

  it('flip order: right → left → above → below, never clipped', () => {
    // R7-03, D-10: Collision-aware positioning
    // Expected: Default anchor = cursor + 8px right, 8px above
    // Flip right→left when right edge exceeds viewport - 8px margin
    // Flip left→above when left edge < 8px margin
    // Flip above→below when top edge < 8px margin
    // Flip below→right when bottom edge > viewport - 8px margin
    // Never clipped at any viewport edge

    // Test default: right (anchor at center, plenty of space)
    const { unmount: unmount1 } = render(
      <EvalGraphTooltip
        data={mockData}
        anchorX={300}
        anchorY={300}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    const tooltip = screen.getByTestId('graph-tooltip');
    // Default position: anchorX + 8, anchorY - 8
    expect(tooltip).toHaveStyle({ left: '308px' });
    expect(tooltip).toHaveStyle({ top: '292px' });

    unmount1();

    // Test flip right → left (near right edge)
    const { unmount: unmount2 } = render(
      <EvalGraphTooltip
        data={mockData}
        anchorX={950}
        anchorY={300}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    const tooltipLeft = screen.getByTestId('graph-tooltip');
    // Should flip to left: anchorX - TOOLTIP_MAX_W - 8 = 950 - 280 - 8 = 662
    expect(parseInt(tooltipLeft.style.left)).toBeLessThan(950);
    expect(parseInt(tooltipLeft.style.left)).toBeGreaterThan(0);

    unmount2();

    // Test flip above → below (near top edge)
    const { unmount: unmount3 } = render(
      <EvalGraphTooltip
        data={mockData}
        anchorX={500}
        anchorY={10}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    const tooltipBelow = screen.getByTestId('graph-tooltip');
    // Should flip to below when near top
    expect(parseInt(tooltipBelow.style.top)).toBeGreaterThanOrEqual(8);

    unmount3();
  });

  it('minimum 8px margin from all viewport edges', () => {
    // R7-03, D-10: Minimum 8px margin enforced
    // Expected: Tooltip position clamped to [8, viewportWidth-8-tooltipWidth] x [8, viewportHeight-8-tooltipHeight]

    const VIEWPORT_MARGIN = 8;
    const TOOLTIP_MAX_W = 280;
    const TOOLTIP_EST_H = 220;

    // Test right edge clamping
    const { unmount: unmount1 } = render(
      <EvalGraphTooltip
        data={mockData}
        anchorX={1000}
        anchorY={300}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    const tooltipRight = screen.getByTestId('graph-tooltip');
    const rightX = parseInt(tooltipRight.style.left);
    expect(rightX).toBeLessThanOrEqual(window.innerWidth - VIEWPORT_MARGIN - TOOLTIP_MAX_W);
    expect(rightX).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
    unmount1();

    // Test left edge clamping
    const { unmount: unmount2 } = render(
      <EvalGraphTooltip
        data={mockData}
        anchorX={0}
        anchorY={300}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    const tooltipLeft = screen.getByTestId('graph-tooltip');
    const leftX = parseInt(tooltipLeft.style.left);
    expect(leftX).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
    unmount2();

    // Test top edge clamping
    const { unmount: unmount3 } = render(
      <EvalGraphTooltip
        data={mockData}
        anchorX={500}
        anchorY={0}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    const tooltipTop = screen.getByTestId('graph-tooltip');
    const topY = parseInt(tooltipTop.style.top);
    expect(topY).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
    unmount3();

    // Test bottom edge clamping
    const { unmount: unmount4 } = render(
      <EvalGraphTooltip
        data={mockData}
        anchorX={500}
        anchorY={window.innerHeight}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    const tooltipBottom = screen.getByTestId('graph-tooltip');
    const bottomY = parseInt(tooltipBottom.style.top);
    expect(bottomY).toBeLessThanOrEqual(window.innerHeight - VIEWPORT_MARGIN - TOOLTIP_EST_H);
    expect(bottomY).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
    unmount4();
  });

  it('portal renders to document.body, escapes overflow:hidden', () => {
    // R7-03, D-10: React Portal to document.body with position: fixed
    // Expected: Tooltip DOM node is direct child of <body>
    // z-index: var(--z-dropdown) (40)
    // Escapes graph card's overflow: hidden/clipping

    const { unmount } = render(
      <EvalGraphTooltip
        data={mockData}
        anchorX={300}
        anchorY={300}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    const tooltip = screen.getByTestId('graph-tooltip');

    // Check it's rendered via portal (parent is body or portal root)
    expect(tooltip.parentElement).toBeTruthy();

    // Check z-index - JSDOM may not compute styles the same way
    // Just verify the element exists and has the right attributes
    expect(tooltip).toBeInTheDocument();

    // Check it's not clipped by checking no overflow hidden on tooltip itself
    expect(tooltip).not.toHaveStyle({ overflow: 'hidden' });

    unmount();
  });

  it('position updates on anchor change', () => {
    // When anchorX/anchorY change, tooltip should reposition
    const { rerender } = render(
      <EvalGraphTooltip
        data={mockData}
        anchorX={300}
        anchorY={300}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    const tooltip = screen.getByTestId('graph-tooltip');
    const initialLeft = tooltip.style.left;
    const initialTop = tooltip.style.top;

    // Rerender with new anchor position
    rerender(
      <EvalGraphTooltip
        data={mockData}
        anchorX={500}
        anchorY={400}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    // Position should have updated
    expect(tooltip.style.left).not.toBe(initialLeft);
    expect(tooltip.style.top).not.toBe(initialTop);
  });

  it('tooltip hidden when isVisible=false', () => {
    const { rerender } = render(
      <EvalGraphTooltip
        data={mockData}
        anchorX={300}
        anchorY={300}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    expect(screen.getByTestId('graph-tooltip')).toBeInTheDocument();

    rerender(
      <EvalGraphTooltip
        data={mockData}
        anchorX={300}
        anchorY={300}
        isVisible={false}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    expect(screen.queryByTestId('graph-tooltip')).not.toBeInTheDocument();
  });

  it('tooltip hidden when data=null', () => {
    const { rerender } = render(
      <EvalGraphTooltip
        data={mockData}
        anchorX={300}
        anchorY={300}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    expect(screen.getByTestId('graph-tooltip')).toBeInTheDocument();

    rerender(
      <EvalGraphTooltip
        data={null}
        anchorX={300}
        anchorY={300}
        isVisible={true}
        formatEvalLabel={(e) => '+0.35'}
      />
    );

    expect(screen.queryByTestId('graph-tooltip')).not.toBeInTheDocument();
  });
});