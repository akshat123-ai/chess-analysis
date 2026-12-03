import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SummaryPanel } from '../../src/components/SummaryPanel';

const mockSetReviewMode = vi.fn();
const mockSetActiveTab = vi.fn();
const mockBuildShareUrl = vi.fn();

function makeSummary(overrides: Record<string, unknown> = {}) {
  return {
    white: { accuracy: 84.5, acpl: 32.1, counts: { Best: 10 } },
    black: { accuracy: 78.2, acpl: 41.7, counts: { Mistake: 2 } },
    classifications: [],
    criticalMoments: [],
    ...overrides,
  };
}

let mockState: Record<string, unknown>;

function setState(overrides: Record<string, unknown> = {}) {
  mockState = {
    summary: null,
    classification: [],
    evaluationsByFen: {},
    ecoCode: null,
    tree: null,
    currentPath: [],
    setReviewMode: mockSetReviewMode,
    setActiveTab: mockSetActiveTab,
    buildShareUrl: mockBuildShareUrl,
    goToPath: vi.fn(),
    enterDrill: vi.fn(),
    annotations: { annotationsByFen: {} },
    ...overrides,
  };
}

vi.mock('../../src/store/chessStore', () => ({
  useChessStore: Object.assign(
    (selector: (s: Record<string, unknown>) => unknown) => selector(mockState),
    { getState: () => mockState }
  ),
}));

function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
}

describe('SummaryPanel — Start Game Review entry (D-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setState();
  });

  it('shows the primary Start Game Review button when analysis summary exists', () => {
    setState({ summary: makeSummary() });
    render(<SummaryPanel />);
    const btn = screen.getByTestId('summary-start-review-btn');
    expect(btn).toBeInTheDocument();
    expect(btn).toHaveTextContent('Start Game Review');
    expect(btn.className).toContain('btn-primary');
  });

  it('does not render Start Game Review when no summary exists', () => {
    render(<SummaryPanel />);
    expect(screen.queryByTestId('summary-start-review-btn')).not.toBeInTheDocument();
  });

  it('clicking Start Game Review activates review mode at ply 0 and opens the review tab', () => {
    setState({ summary: makeSummary() });
    render(<SummaryPanel />);
    fireEvent.click(screen.getByTestId('summary-start-review-btn'));
    expect(mockSetReviewMode).toHaveBeenCalledWith({ active: true, currentPly: 0 });
    expect(mockSetActiveTab).toHaveBeenCalledWith('review');
  });
});

describe('SummaryPanel — Share Link (D-09)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setState({ summary: makeSummary() });
  });

  it('renders a secondary Share Link button beside Start Game Review', () => {
    render(<SummaryPanel />);
    const share = screen.getByTestId('summary-share-link-btn');
    expect(share).toBeInTheDocument();
    expect(share).toHaveTextContent('Share Link');
    expect(share.className).toContain('btn-secondary');
  });

  it('clicking Share Link builds a share URL, copies it, and shows a Link copied toast', async () => {
    mockBuildShareUrl.mockResolvedValue('https://chess.example/#s=abc');
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    render(<SummaryPanel />);
    fireEvent.click(screen.getByTestId('summary-share-link-btn'));
    await waitFor(() => {
      expect(mockBuildShareUrl).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(screen.getByTestId('share-link-toast')).toHaveTextContent('Link copied');
    });
    expect(writeText).toHaveBeenCalledWith('https://chess.example/#s=abc');
  });

  it('shows the clipboard-blocked toast when the clipboard write fails', async () => {
    mockBuildShareUrl.mockResolvedValue('https://chess.example/#s=abc');
    const writeText = vi.fn().mockRejectedValue(new Error('blocked'));
    stubClipboard(writeText);
    render(<SummaryPanel />);
    fireEvent.click(screen.getByTestId('summary-share-link-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('share-link-toast')).toHaveTextContent(
        'Clipboard blocked. Link ready — press Ctrl+C'
      );
    });
  });

  it('shows the too-long toast with a Download .pgn action when the URL exceeds the limit', async () => {
    mockBuildShareUrl.mockRejectedValue(new Error('TOO_LONG'));
    render(<SummaryPanel />);
    fireEvent.click(screen.getByTestId('summary-share-link-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('share-link-toast')).toHaveTextContent(
        'Game too long for URL — use Download .pgn'
      );
    });
    expect(screen.getByTestId('share-link-toast-action')).toHaveTextContent('Download .pgn');
  });
});

describe('SummaryPanel — phase accuracy (D-11)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setState({ summary: makeSummary() });
  });

  it('renders phase accuracies in "Opening: X.X% | Middlegame: Y.Y% | Endgame: Z.Z%" format', () => {
    setState({
      summary: makeSummary({
        phaseAccuracy: { opening: 92.3, middlegame: 87, endgame: 95.8 },
      }),
    });
    render(<SummaryPanel />);
    expect(screen.getByTestId('phase-accuracy-opening')).toHaveTextContent('Opening: 92.3%');
    expect(screen.getByTestId('phase-accuracy-middlegame')).toHaveTextContent('Middlegame: 87.0%');
    expect(screen.getByTestId('phase-accuracy-endgame')).toHaveTextContent('Endgame: 95.8%');
  });

  it('formats one-decimal precision even for whole-number accuracies', () => {
    setState({
      summary: makeSummary({ phaseAccuracy: { opening: 92, middlegame: 88, endgame: 90 } }),
    });
    render(<SummaryPanel />);
    expect(screen.getByTestId('phase-accuracy-opening')).toHaveTextContent('Opening: 92.0%');
  });

  it('styles the phase accuracy values as semibold mono secondary labels', () => {
    setState({
      summary: makeSummary({ phaseAccuracy: { opening: 92.3, middlegame: 87, endgame: 95.8 } }),
    });
    render(<SummaryPanel />);
    const opening = screen.getByTestId('phase-accuracy-opening');
    expect(opening.className).toContain('font-semibold');
    expect(opening.className).toContain('font-mono');
  });

  it('hides the whole phase accuracy row when any phase is null (game too short)', () => {
    setState({
      summary: makeSummary({
        phaseAccuracy: { opening: 92.3, middlegame: null, endgame: 95.8 },
      }),
    });
    render(<SummaryPanel />);
    expect(screen.queryByTestId('phase-accuracy-opening')).not.toBeInTheDocument();
    expect(screen.queryByTestId('phase-accuracy-middlegame')).not.toBeInTheDocument();
    expect(screen.queryByTestId('phase-accuracy-endgame')).not.toBeInTheDocument();
  });

  it('hides the phase accuracy row when phaseAccuracy is absent', () => {
    render(<SummaryPanel />);
    expect(screen.queryByTestId('phase-accuracy-opening')).not.toBeInTheDocument();
  });
});

describe('SummaryPanel — Performance Elo (D-12)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setState({ summary: makeSummary() });
  });

  it('renders performance Elo as "White: NNNN | Black: MMMM" integers', () => {
    setState({
      summary: makeSummary({ performanceElo: { white: 2150, black: 1980 } }),
    });
    render(<SummaryPanel />);
    expect(screen.getByTestId('performance-elo-white')).toHaveTextContent('White: 2150');
    expect(screen.getByTestId('performance-elo-black')).toHaveTextContent('Black: 1980');
  });

  it('hides the performance Elo row when performanceElo is absent', () => {
    render(<SummaryPanel />);
    expect(screen.queryByTestId('performance-elo-white')).not.toBeInTheDocument();
    expect(screen.queryByTestId('performance-elo-black')).not.toBeInTheDocument();
  });
});
