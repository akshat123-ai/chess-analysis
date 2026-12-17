import React, { useEffect } from 'react';
import { useChessStore } from '../../store/chessStore';
import { DrillBoard } from './DrillBoard';
import { DrillFeedback } from './DrillFeedback';
import { getNodeAtPath } from '@chess/core';

export const DrillMode = () => {
  const {
    drill,
    tree,
    currentPath,
    classification,
    evaluationsByFen,
    enterDrill,
    exitDrill,
  } = useChessStore();


  // Sync drill state when entering from a classified move
  // This is called externally when user clicks "Retry Mistake"
  // The component just renders when drill.active is true

  useEffect(() => {
    // Ensure we have the right data when drill becomes active
    if (drill.active && drill.fenBefore) {
      // The drill is already initialized with enterDrill
      // Just ensure we're viewing the right position
    }
  }, [drill.active]);

  if (!drill.active) {
    return null;
  }

  const currentNode = getNodeAtPath(tree, currentPath);
  const currentFen = currentNode?.fenAfter || currentNode?.fenBefore || '';

  // Get the evaluation for the drill position to show variations
  const evaluation = evaluationsByFen[drill.fenBefore];
  const variations = evaluation?.variations || [];

  return (
    <div
      data-testid="drill-mode"
      className="drill-mode"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-4)',
        padding: 'var(--space-4)',
        backgroundColor: 'var(--surface-0)',
        borderRadius: 'var(--radius-lg)',
        border: '2px solid var(--accent)',
        boxShadow: 'var(--shadow-lg)',
      }}
      role="region"
      aria-label="Retry Mistake Drill"
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingBottom: 'var(--space-3)',
        borderBottom: '1px solid var(--border-color)',
      }}>
        <h2 style={{
          margin: 0,
          fontSize: 'var(--font-xl)',
          fontWeight: 600,
          color: 'var(--text-primary)',
        }}>
          Retry Mistake
        </h2>
        <button
          onClick={() => exitDrill()}
          style={{
            padding: 'var(--space-1) var(--space-3)',
            backgroundColor: 'transparent',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--text-secondary)',
            fontSize: 'var(--font-sm)',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          aria-label="Exit drill mode"
        >
          Exit
        </button>
      </div>

      <div style={{
        display: 'flex',
        gap: 'var(--space-4)',
        flexWrap: 'wrap',
      }}>
        <div style={{ flex: 1, minWidth: 300 }}>
          <DrillBoard />
        </div>

        <div style={{
          flex: 1,
          minWidth: 280,
          maxWidth: 400,
          display: 'flex',
          flexDirection: 'column',
        }}>
          {/* Position info */}
          <div style={{
            padding: 'var(--space-3)',
            backgroundColor: 'var(--surface-1)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-color)',
            marginBottom: 'var(--space-3)',
          }}>
            <div style={{
              fontSize: 'var(--font-sm)',
              color: 'var(--text-secondary)',
              marginBottom: 'var(--space-1)',
            }}>
              Position: {drill.fenBefore}
            </div>
            <div style={{
              fontSize: 'var(--font-sm)',
              color: 'var(--text-secondary)',
              marginBottom: 'var(--space-1)',
            }}>
              Best Move: {drill.bestMoveUci}
            </div>
            <div style={{
              fontSize: 'var(--font-sm)',
              color: 'var(--text-secondary)',
            }}>
              Classification: {drill.classification?.class || 'Unknown'}
            </div>
          </div>

          <DrillFeedback />
        </div>
      </div>
    </div>
  );
}

DrillMode.displayName = 'DrillMode';