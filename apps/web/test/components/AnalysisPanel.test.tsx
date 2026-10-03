import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AnalysisPanel } from '../../src/components/AnalysisPanel';
import { useChessStore } from '../../src/store/chessStore';

vi.mock('../../src/store/chessStore', () => ({
  useChessStore: vi.fn(),
}));

describe('AnalysisPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (useChessStore as any).mockReturnValue({
      tree: { root: { children: [] } },
      addAnalysisResult: vi.fn(),
    });
    
    class MockEventSource {
      addEventListener = vi.fn();
      close = vi.fn();
    }
    global.EventSource = MockEventSource as any;
    
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ jobId: '123' })
    }) as any;
  });

  it('renders start button', () => {
    render(<AnalysisPanel />);
    expect(screen.getByText('Start Full Analysis')).toBeDefined();
  });

  it('handles progress events and updates UI', async () => {
    const messageHandlers: Record<string, (e: any) => void> = {};
    
    class MockEventSource2 {
      addEventListener(type: string, handler: any) {
        messageHandlers[type] = handler;
      }
      close() {}
    }
    global.EventSource = MockEventSource2 as any;

    render(<AnalysisPanel />);
    fireEvent.click(screen.getByText('Start Full Analysis'));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalled();
    });

    // Simulate start event
    if (messageHandlers['start']) {
      messageHandlers['start']({ data: JSON.stringify({ total: 10 }) });
    }
    
    // Simulate progress event
    if (messageHandlers['progress']) {
      messageHandlers['progress']({ data: JSON.stringify({ current: 5, total: 10 }) });
    }

    await waitFor(() => {
      expect(screen.getByText('5 / 10')).toBeDefined();
    });
  });

  it('shows error banner on API error', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('Network Error')) as any;
    
    render(<AnalysisPanel />);
    fireEvent.click(screen.getByText('Start Full Analysis'));

    await waitFor(() => {
      expect(screen.getByText('Network Error')).toBeDefined();
    });
  });

  it('calls cancel API when cancel button is clicked', async () => {
    render(<AnalysisPanel />);
    fireEvent.click(screen.getByText('Start Full Analysis'));

    await waitFor(() => {
      expect(screen.getByText('Cancel')).toBeDefined();
    });

    fireEvent.click(screen.getByText('Cancel'));
    
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/jobs/123'), { method: 'DELETE' });
    });
  });
  
  it('shows fallback notice when server is busy', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      text: async () => 'SERVER_BUSY'
    }) as any;
    
    render(<AnalysisPanel />);
    fireEvent.click(screen.getByText('Start Full Analysis'));

    await waitFor(() => {
      expect(screen.getByText(/SERVER_BUSY/i)).toBeDefined();
    });
  });
});
