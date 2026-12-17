import React, { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { MoveArrowsOverlay, MoveArrowsLegend } from '../../src/components/MoveArrows';

describe('MoveArrows Component (Step 3)', () => {
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  it('calculates arrow squares for a known position', () => {
    render(
      <div>
        <MoveArrowsLegend
          fen={startFen}
          bestMoveUci="e2e4"
          playedMoveUci="d2d4"
          threatMoveUci={null}
          showBest={true}
          showPlayed={true}
          showThreat={false}
          onToggleBest={() => {}}
          onTogglePlayed={() => {}}
          onToggleThreat={() => {}}
        />
        <div style={{ position: 'relative', width: '400px', height: '400px' }}>
          <MoveArrowsOverlay
            fen={startFen}
            bestMoveUci="e2e4"
            playedMoveUci="d2d4"
            threatMoveUci={null}
            showBest={true}
            showPlayed={true}
            showThreat={false}
          />
        </div>
      </div>
    );

    // Assert Best Arrow squares
    const bestArrow = screen.getByTestId('best-move-arrow');
    expect(bestArrow).toBeInTheDocument();
    expect(bestArrow).toHaveAttribute('data-from', 'e2');
    expect(bestArrow).toHaveAttribute('data-to', 'e4');

    // Assert Played Arrow squares
    const playedArrow = screen.getByTestId('played-move-arrow');
    expect(playedArrow).toBeInTheDocument();
    expect(playedArrow).toHaveAttribute('data-from', 'd2');
    expect(playedArrow).toHaveAttribute('data-to', 'd4');

    // Assert legend text
    expect(screen.getByTestId('best-arrow-label')).toHaveTextContent('Best: e4');
    expect(screen.getByTestId('played-arrow-label')).toHaveTextContent('Played: d4');
  });

  it('supports toggle buttons to hide and show arrows (toggles)', () => {
    const TestContainer = () => {
      const [showBest, setShowBest] = useState(true);
      const [showPlayed, setShowPlayed] = useState(true);
      const [showThreat, setShowThreat] = useState(false);

      return (
        <div>
          <MoveArrowsLegend
            fen={startFen}
            bestMoveUci="e2e4"
            playedMoveUci="d2d4"
            threatMoveUci={null}
            showBest={showBest}
            showPlayed={showPlayed}
            showThreat={showThreat}
            onToggleBest={() => setShowBest(!showBest)}
            onTogglePlayed={() => setShowPlayed(!showPlayed)}
            onToggleThreat={() => setShowThreat(!showThreat)}
          />
          <div style={{ position: 'relative', width: '400px', height: '400px' }}>
            <MoveArrowsOverlay
              fen={startFen}
              bestMoveUci="e2e4"
              playedMoveUci="d2d4"
              threatMoveUci={null}
              showBest={showBest}
              showPlayed={showPlayed}
              showThreat={showThreat}
            />
          </div>
        </div>
      );
    };

    render(<TestContainer />);

    // Initially both arrows visible
    expect(screen.getByTestId('best-move-arrow')).toBeInTheDocument();
    expect(screen.getByTestId('played-move-arrow')).toBeInTheDocument();

    // Toggle best arrow OFF
    fireEvent.click(screen.getByTestId('toggle-best-arrow'));
    expect(screen.queryByTestId('best-move-arrow')).not.toBeInTheDocument();
    expect(screen.getByTestId('played-move-arrow')).toBeInTheDocument();

    // Toggle played arrow OFF
    fireEvent.click(screen.getByTestId('toggle-played-arrow'));
    expect(screen.queryByTestId('played-move-arrow')).not.toBeInTheDocument();
  });

  it('renders none when no eval is available (none shown when no eval)', () => {
    const { container } = render(
      <div>
        <MoveArrowsLegend
          fen={startFen}
          bestMoveUci={null}
          playedMoveUci={null}
          threatMoveUci={null}
          showBest={true}
          showPlayed={true}
          showThreat={false}
          onToggleBest={() => {}}
          onTogglePlayed={() => {}}
          onToggleThreat={() => {}}
        />
        <div style={{ position: 'relative', width: '400px', height: '400px' }}>
          <MoveArrowsOverlay
            fen={startFen}
            bestMoveUci={null}
            playedMoveUci={null}
            threatMoveUci={null}
            showBest={true}
            showPlayed={true}
            showThreat={false}
          />
        </div>
      </div>
    );

    expect(screen.queryByTestId('best-move-arrow')).not.toBeInTheDocument();
    expect(screen.queryByTestId('played-move-arrow')).not.toBeInTheDocument();
    expect(screen.queryByTestId('best-arrow-label')).not.toBeInTheDocument();
    expect(screen.queryByTestId('played-arrow-label')).not.toBeInTheDocument();
  });
});
