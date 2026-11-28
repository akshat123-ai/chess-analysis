import React from 'react';
import { useChessStore } from '../../store/chessStore';
import { Play, Lightbulb, RotateCcw, SkipForward } from 'lucide-react';

export const DrillFeedback = React.memo(() => {
  const { drill } = useChessStore();

  if (!drill.active) {
    return null;
  }

  const { status, attempt, classification, coachAdvice, hintSquare } = drill;

  const isSolved = status === 'solved';
  const isFailed = status === 'failed';
  const isSolving = status === 'solving';

  const showHint = attempt > 1 || isFailed;
  const showSolution = !isSolved; // Always show solution button unless solved

  // Play success sound when solved
  React.useEffect(() => {
    if (isSolved) {
      const audio = new Audio('/sounds/success.mp3');
      audio.volume = 0.3;
      audio.play().catch(() => {
        // Fallback: use Web Audio API for a simple beep
        try {
          const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
          const oscillator = ctx.createOscillator();
          const gainNode = ctx.createGain();
          oscillator.connect(gainNode);
          gainNode.connect(ctx.destination);
          oscillator.type = 'sine';
          oscillator.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
          oscillator.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
          oscillator.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2); // G5
          gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
          gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
          oscillator.start(ctx.currentTime);
          oscillator.stop(ctx.currentTime + 0.5);
        } catch {
          // Ignore audio errors
        }
      });
    }
  }, [isSolved]);

  return (
    <div 
      data-testid="drill-feedback"
      className="drill-feedback"
      style={{
        padding: 'var(--space-4)',
        backgroundColor: 'var(--surface-1)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border-color)',
        marginTop: 'var(--space-4)',
      }}
      role="status"
      aria-live="polite"
    >
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: 'var(--space-3)',
        marginBottom: 'var(--space-3)',
        flexWrap: 'wrap',
      }}>
        <div style={{
          fontSize: 'var(--font-lg)',
          fontWeight: 600,
          color: isSolved ? 'var(--success)' : isFailed ? 'var(--warning)' : 'var(--text-primary)',
        }}>
          {isSolved ? 'Solved!' : isFailed ? 'Try again' : 'Your move'}
        </div>
        <div style={{
          fontSize: 'var(--font-sm)',
          color: 'var(--text-secondary)',
          backgroundColor: 'var(--surface-2)',
          padding: 'var(--space-1) var(--space-2)',
          borderRadius: 'var(--radius-full)',
        }}>
          Attempt {attempt}
        </div>
      </div>

      {isSolved && (
        <div style={{ 
          color: 'var(--success)', 
          fontSize: 'var(--font-md)',
          marginBottom: 'var(--space-3)',
        }}>
          Your move matches the engine's top choice.
        </div>
      )}

      {isFailed && (
        <div style={{ 
          color: 'var(--warning)', 
          fontSize: 'var(--font-md)',
          marginBottom: 'var(--space-3)',
        }}>
          That move loses {classification?.cpLoss ?? 0}cp / {classification?.winPctLoss ?? 0}% vs best.
        </div>
      )}

      {coachAdvice && (
        <div style={{
          fontSize: 'var(--font-sm)',
          color: 'var(--text-secondary)',
          padding: 'var(--space-3)',
          backgroundColor: 'var(--surface-2)',
          borderRadius: 'var(--radius-md)',
          borderLeft: '3px solid var(--accent)',
          marginBottom: 'var(--space-3)',
          lineHeight: 1.5,
        }}>
          {coachAdvice.text}
          {coachAdvice.refutation && (
            <div style={{ marginTop: 'var(--space-2)', fontStyle: 'italic' }}>
              {coachAdvice.refutation}
            </div>
          )}
        </div>
      )}

      <div style={{ 
        display: 'flex', 
        gap: 'var(--space-2)', 
        flexWrap: 'wrap',
        marginTop: 'var(--space-3)',
      }}>
        {showHint && (
          <button
            data-testid="drill-hint-btn"
            onClick={() => drill.requestHint()}
            disabled={isSolved}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-1)',
              padding: 'var(--space-2) var(--space-3)',
              backgroundColor: 'var(--surface-2)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-primary)',
              fontSize: 'var(--font-sm)',
              cursor: isSolved ? 'not-allowed' : 'pointer',
              opacity: isSolved ? 0.5 : 1,
              transition: 'all 0.15s ease',
            }}
            aria-label="Show hint - highlights the best move's starting square"
          >
            <Lightbulb size={16} />
            Hint
          </button>
        )}

        {showSolution && (
          <button
            data-testid="drill-show-solution-btn"
            onClick={() => drill.showSolution()}
            disabled={isSolved}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-1)',
              padding: 'var(--space-2) var(--space-3)',
              backgroundColor: 'var(--surface-2)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-primary)',
              fontSize: 'var(--font-sm)',
              cursor: isSolved ? 'not-allowed' : 'pointer',
              opacity: isSolved ? 0.5 : 1,
              transition: 'all 0.15s ease',
            }}
            aria-label="Show solution - animates the best move"
          >
            <RotateCcw size={16} />
            Show Solution
          </button>
        )}

        <button
          data-testid="drill-play-out-btn"
          onClick={() => drill.playOut()}
          disabled={isSolving}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-1)',
            padding: 'var(--space-2) var(--space-3)',
            backgroundColor: 'var(--accent)',
            border: 'none',
            borderRadius: 'var(--radius-md)',
            color: 'var(--accent-foreground)',
            fontSize: 'var(--font-sm)',
            fontWeight: 500,
            cursor: isSolving ? 'not-allowed' : 'pointer',
            opacity: isSolving ? 0.5 : 1,
            transition: 'all 0.15s ease',
          }}
          aria-label="Play out - continue playing against the engine from this position"
        >
          <Play size={16} />
          Play Out
        </button>

        <button
          data-testid="drill-exit-btn"
          onClick={() => drill.exitDrill()}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-1)',
            padding: 'var(--space-2) var(--space-3)',
            backgroundColor: 'var(--surface-2)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--text-primary)',
            fontSize: 'var(--font-sm)',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          aria-label="Exit drill - return to analysis"
        >
          <SkipForward size={16} />
          Exit
        </button>
      </div>

      {hintSquare && (
        <div style={{
          marginTop: 'var(--space-3)',
          padding: 'var(--space-2)',
          backgroundColor: 'var(--accent)',
          color: 'var(--accent-foreground)',
          borderRadius: 'var(--radius-md)',
          fontSize: 'var(--font-sm)',
          fontWeight: 500,
          textAlign: 'center',
          animation: 'pulse 1s ease-in-out infinite',
        }}>
          Hint: Start from {hintSquare.toUpperCase()}
        </div>
      )}

      <style jsx>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
      `}</style>
    </div>
  );
});

DrillFeedback.displayName = 'DrillFeedback';