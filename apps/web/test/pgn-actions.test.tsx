import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Page from '../src/app/page';
import { useChessStore } from '../src/store/chessStore';
import React from 'react';

// ─────────────────────────────────────────────────────────────────────────────
// Phase 05 Plan 03: Header PGN Overflow Menu Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('Page header PGN overflow menu', () => {
  beforeEach(() => {
    const pgn = '1. e4 e5 2. Nf3 Nc6';
    useChessStore.getState().loadPgn(pgn);

    // Mock clipboard API
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      writable: true,
    });

    // Restore matchMedia to jsdom default (prevents pollution from other test files)
    const defaultMatchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    Object.defineProperty(window, 'matchMedia', {
      value: defaultMatchMedia,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('header-more-btn visibility', () => {
    it('is present in the header bar', async () => {
      render(<Page />);
      await vi.waitFor(() => {
        const btn = document.querySelector('[data-testid="header-more-btn"]');
        expect(btn).toBeInTheDocument();
      });
    });
  });

  describe('pgn-menu', () => {
    it('opens on click of header-more-btn', async () => {
      render(<Page />);
      await vi.waitFor(() => {
        const btn = document.querySelector('[data-testid="header-more-btn"]');
        expect(btn).toBeInTheDocument();
      });
      fireEvent.click(document.querySelector('[data-testid="header-more-btn"]')!);
      await vi.waitFor(() => {
        const menu = document.querySelector('[data-testid="pgn-menu"]');
        expect(menu).toBeInTheDocument();
        expect(menu?.getAttribute('role')).toBe('menu');
      });
    });

    it('contains pgn-menu-copy and pgn-menu-download items', async () => {
      render(<Page />);
      await vi.waitFor(() => {
        const btn = document.querySelector('[data-testid="header-more-btn"]');
        expect(btn).toBeInTheDocument();
      });
      fireEvent.click(document.querySelector('[data-testid="header-more-btn"]')!);
      await vi.waitFor(() => {
        expect(document.querySelector('[data-testid="pgn-menu-copy"]')).toBeInTheDocument();
        expect(document.querySelector('[data-testid="pgn-menu-download"]')).toBeInTheDocument();
      });
    });

    it('Copy PGN calls navigator.clipboard.writeText', async () => {
      const mockWrite = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: mockWrite },
        writable: true,
      });
      render(<Page />);
      await vi.waitFor(() => {
        const btn = document.querySelector('[data-testid="header-more-btn"]');
        expect(btn).toBeInTheDocument();
      });
      fireEvent.click(document.querySelector('[data-testid="header-more-btn"]')!);
      await vi.waitFor(() => {
        expect(document.querySelector('[data-testid="pgn-menu-copy"]')).toBeInTheDocument();
      });
      fireEvent.click(document.querySelector('[data-testid="pgn-menu-copy"]')!);
      await vi.waitFor(() => {
        expect(mockWrite).toHaveBeenCalled();
      });
    });
  });
});