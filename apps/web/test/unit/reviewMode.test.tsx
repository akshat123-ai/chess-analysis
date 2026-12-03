import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ReviewPanel } from '../../src/components/ReviewPanel';

// Mock store
const mockSetReviewMode = vi.fn();
const mockSetActiveTab = vi.fn();
const mockBuildShareUrl = vi.fn();
const mockGoToPath = vi.fn();
const mockSetPreview = vi.fn();
const mockEnterDrill = vi.fn();
const mockGetCurrentPath = vi.fn(() => []);

vi.mock('../../src/store/chessStore', () => ({
  useChessStore: (selector: (s: any) => any) => {
    const state = {
      reviewMode: { active: false, currentPly: 0, autoPlay: { active: false, speed: 1 } },
      activeTab: 'summary',
      summary: null,
      classification: [],
      evaluationsByFen: {},
      tree: { root: { fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', children: [] } },
      ecoCode: undefined,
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
  });
});
