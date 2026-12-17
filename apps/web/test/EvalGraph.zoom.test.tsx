import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EvalGraph, pinchScaleFactor, pinchTargetScale, pinchTranslateX } from '../src/components/EvalGraph';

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
    evalWhite: { kind: 'cp' as const, value: 10 },
    winPercent: 50,
    classification: null,
  },
  {
    ply: 3,
    moveNumber: 2,
    color: 'w' as const,
    san: 'Nf3',
    fen: 'fen3',
    evalWhite: { kind: 'cp' as const, value: 25 },
    winPercent: 54,
    classification: null,
  },
  {
    ply: 4,
    moveNumber: 2,
    color: 'b' as const,
    san: 'Nc6',
    fen: 'fen4',
    evalWhite: { kind: 'cp' as const, value: 15 },
    winPercent: 51,
    classification: null,
  },
];

describe('EvalGraph pinch zoom (R6-02)', () => {
  describe('pinchScaleFactor', () => {
    it('returns 2 when fingers spread to 2x the start distance', () => {
      expect(pinchScaleFactor(100, 200)).toBe(2);
    });

    it('returns 0.5 when fingers come together to half the start distance', () => {
      expect(pinchScaleFactor(200, 100)).toBe(0.5);
    });

    it('returns 1 when start distance is zero (guarded)', () => {
      expect(pinchScaleFactor(0, 50)).toBe(1);
    });

    it('returns 1 when start and current distances are equal', () => {
      expect(pinchScaleFactor(150, 150)).toBe(1);
    });
  });

  describe('pinchTargetScale', () => {
    it('returns 2 when startScale=1 and fingers spread 2x', () => {
      expect(pinchTargetScale(1, 100, 200)).toBe(2);
    });

    it('returns 1 when startScale=0.5 and fingers spread 2x', () => {
      expect(pinchTargetScale(0.5, 100, 200)).toBe(1);
    });

    it('returns 1 when startScale=2 and fingers come together to 0.5x', () => {
      expect(pinchTargetScale(2, 200, 100)).toBe(1);
    });

    it('returns startScale when distances are equal', () => {
      expect(pinchTargetScale(1.5, 100, 100)).toBe(1.5);
    });
  });

  describe('pinchTranslateX', () => {
    it('computes translateX to keep anchor point stationary', () => {
      // midVbX=50, anchorDataX=10, targetScale=2 -> 50 - 10*2 = 30
      expect(pinchTranslateX(50, 10, 2)).toBe(30);
    });

    it('returns midVbX - anchorDataX when scale is 1', () => {
      expect(pinchTranslateX(50, 10, 1)).toBe(40);
    });

    it('returns midVbX when anchorDataX is 0', () => {
      expect(pinchTranslateX(50, 0, 3)).toBe(50);
    });
  });

  describe('integration: two-finger pinch on rendered component', () => {
    let container: HTMLElement;

    beforeEach(() => {
      const { container: c } = render(<EvalGraph dataPoints={mockPoints} />);
      container = c;
    });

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

    it('spreads two fingers to zoom in, committing transform > 1 on gesture end', async () => {
      const svg = container.querySelector('[data-testid="graph-plot"]') as SVGSVGElement;
      expect(svg).toBeInTheDocument();

      // Mock getBoundingClientRect since jsdom returns zeros
      const rect = mockSvgRect(svg);

      // Simulate two pointerdown events
      const pointer1 = {
        clientX: rect.left + rect.width * 0.3,
        clientY: rect.top + rect.height * 0.5,
        pointerId: 1,
        pointerType: 'touch',
        button: 0,
        currentTarget: svg,
        bubbles: true,
        cancelable: true,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      };

      const pointer2 = {
        clientX: rect.left + rect.width * 0.7,
        clientY: rect.top + rect.height * 0.5,
        pointerId: 2,
        pointerType: 'touch',
        button: 0,
        currentTarget: svg,
        bubbles: true,
        cancelable: true,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      };

      // Fire pointerdown for both fingers
      act(() => {
        fireEvent.pointerDown(svg, pointer1);
        fireEvent.pointerDown(svg, pointer2);
      });

      // Now spread fingers: move pointer2 outward
      const spreadPointer2 = {
        ...pointer2,
        clientX: rect.left + rect.width * 0.9,
        clientY: rect.top + rect.height * 0.5,
      };

      act(() => {
        fireEvent.pointerMove(svg, spreadPointer2);
      });

      // Fire pointerup for both fingers to end the gesture
      act(() => {
        fireEvent.pointerUp(svg, pointer1);
        fireEvent.pointerUp(svg, pointer2);
      });

      // The committed transform should reflect a scale > 1
      const viewport = container.querySelector('[data-testid="graph-viewport"]') as SVGGElement;
      expect(viewport).toBeInTheDocument();

      const transform = viewport.style.transform;
      expect(transform).toContain('scale(');

      // Extract scale from transform string
      const scaleMatch = transform.match(/scale\(([\d.]+)\)/);
      expect(scaleMatch).not.toBeNull();
      if (scaleMatch) {
        const scale = parseFloat(scaleMatch[1]);
        expect(scale).toBeGreaterThan(1);
      }
    });

    it('brings fingers together to zoom out, committing transform < 1 on gesture end', async () => {
      const svg = container.querySelector('[data-testid="graph-plot"]') as SVGSVGElement;
      const rect = mockSvgRect(svg);

      // Start with fingers spread wide
      const pointer1 = {
        clientX: rect.left + rect.width * 0.2,
        clientY: rect.top + rect.height * 0.5,
        pointerId: 1,
        pointerType: 'touch',
        button: 0,
        currentTarget: svg,
        bubbles: true,
        cancelable: true,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      };

      const pointer2 = {
        clientX: rect.left + rect.width * 0.8,
        clientY: rect.top + rect.height * 0.5,
        pointerId: 2,
        pointerType: 'touch',
        button: 0,
        currentTarget: svg,
        bubbles: true,
        cancelable: true,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      };

      act(() => {
        fireEvent.pointerDown(svg, pointer1);
        fireEvent.pointerDown(svg, pointer2);
      });

      // Bring fingers together
      const pinchPointer2 = {
        ...pointer2,
        clientX: rect.left + rect.width * 0.45,
        clientY: rect.top + rect.height * 0.5,
      };

      act(() => {
        fireEvent.pointerMove(svg, pinchPointer2);
      });

      act(() => {
        fireEvent.pointerUp(svg, pointer1);
        fireEvent.pointerUp(svg, pointer2);
      });

      const viewport = container.querySelector('[data-testid="graph-viewport"]') as SVGGElement;
      const transform = viewport.style.transform;
      const scaleMatch = transform.match(/scale\(([\d.]+)\)/);
      expect(scaleMatch).not.toBeNull();
      if (scaleMatch) {
        const scale = parseFloat(scaleMatch[1]);
        expect(scale).toBeLessThan(1);
      }
    });
  });
});