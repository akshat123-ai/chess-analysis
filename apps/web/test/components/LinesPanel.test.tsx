import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { LinesPanel, CandidateLine } from '../../src/components/LinesPanel';
import { useChessStore } from '../../src/store/chessStore';
import { getNodeAtPath } from '@chess/core';

describe('LinesPanel Component (Step 4)', () => {
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const mockLines: CandidateLine[] = [
    {
      multipv: 1,
      depth: 18,
      score: { kind: 'cp', value: 35, depth: 18, pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], multipv: 1 },
      pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6'],
    },
    {
      multipv: 2,
      depth: 18,
      score: { kind: 'cp', value: 25, depth: 18, pv: ['d2d4', 'd7d5', 'c2c4'], multipv: 2 },
      pv: ['d2d4', 'd7d5', 'c2c4'],
    },
  ];

  beforeEach(() => {
    useChessStore.getState().loadPgn('1. e4 e5');
    // Navigate to start position (ply 0)
    useChessStore.getState().goToPath([]);
    useChessStore.setState({
      evaluationsByFen: {
        [startFen]: {
          fen: startFen,
          depth: 18,
          evaluation: mockLines[0].score,
          variations: mockLines as any,
        },
      },
      // Set multipv to 2 so both test lines are displayed
      multipv: 2,
    });
  });

  it('renders MultiPV lines with SAN moves', () => {
    render(<LinesPanel lines={mockLines} fen={startFen} />);

    expect(screen.getByTestId('lines-panel')).toBeInTheDocument();
    expect(screen.getByTestId('candidate-line-1')).toBeInTheDocument();
    expect(screen.getByTestId('candidate-line-2')).toBeInTheDocument();

    // Line 1 should display e4, e5, Nf3, Nc6
    expect(screen.getByTestId('pv-move-1-0')).toHaveTextContent('e4');
    expect(screen.getByTestId('pv-move-1-1')).toHaveTextContent('e5');
    expect(screen.getByTestId('pv-move-1-2')).toHaveTextContent('Nf3');
    expect(screen.getByTestId('pv-move-1-3')).toHaveTextContent('Nc6');
  });

  it('preview does not mutate the main tree (preview does not mutate the main tree)', () => {
    const initialTreeJson = JSON.stringify(useChessStore.getState().tree);
    const initialPath = [...useChessStore.getState().currentPath];

    render(<LinesPanel lines={mockLines} fen={startFen} />);

    // Click on move Nf3 (index 2 in line 1)
    const moveNf3 = screen.getByTestId('pv-move-1-2');
    fireEvent.click(moveNf3);

    const stateAfterPreview = useChessStore.getState();
    // Preview path is set
    expect(stateAfterPreview.previewPath).toEqual(['e2e4', 'e7e5', 'g1f3']);
    expect(stateAfterPreview.previewFen).toBeDefined();

    // Tree and currentPath MUST NOT be mutated!
    expect(JSON.stringify(stateAfterPreview.tree)).toBe(initialTreeJson);
    expect(stateAfterPreview.currentPath).toEqual(initialPath);

    // Preview banner is now visible
    expect(screen.getByTestId('preview-banner')).toBeInTheDocument();
    expect(screen.getByTestId('back-to-game-btn')).toBeInTheDocument();
    expect(screen.getByTestId('add-as-variation-btn')).toBeInTheDocument();
  });

  it('restores state when back-to-game is clicked (back-to-game restores)', () => {
    const initialTreeJson = JSON.stringify(useChessStore.getState().tree);

    render(<LinesPanel lines={mockLines} fen={startFen} />);

    // Click to preview
    fireEvent.click(screen.getByTestId('pv-move-1-1'));
    expect(useChessStore.getState().previewPath).not.toBeNull();

    // Click "Back to game"
    const backBtn = screen.getByTestId('back-to-game-btn');
    fireEvent.click(backBtn);

    // Preview state cleared
    expect(useChessStore.getState().previewPath).toBeNull();
    expect(useChessStore.getState().previewFen).toBeNull();

    // Main tree still untouched
    expect(JSON.stringify(useChessStore.getState().tree)).toBe(initialTreeJson);
  });

  it('adds one variation node to tree when add-as-variation is clicked (add-as-variation adds one node)', () => {
    const rootBefore = useChessStore.getState().tree.root;
    const childrenCountBefore = rootBefore.children.length; // 1 (e4)

    render(<LinesPanel lines={mockLines} fen={startFen} />);

    // Click on d4 in line 2 to preview (d2d4)
    fireEvent.click(screen.getByTestId('pv-move-2-0'));
    expect(useChessStore.getState().previewPath).toEqual(['d2d4']);

    // Click "Add as variation"
    const addVarBtn = screen.getByTestId('add-as-variation-btn');
    fireEvent.click(addVarBtn);

    // Preview cleared
    expect(useChessStore.getState().previewPath).toBeNull();

    // Check root node now has exactly one more child node (1. d4 added as variation)
    const updatedTree = useChessStore.getState().tree;
    expect(updatedTree.root.children.length).toBe(childrenCountBefore + 1);

    // New child is d4
    expect(updatedTree.root.children[childrenCountBefore].san).toBe('d4');

    // Current path navigated to that newly added node
    expect(useChessStore.getState().currentPath).toEqual([childrenCountBefore]);
  });
});
