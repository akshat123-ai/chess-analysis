/**
 * AudioToggle - Header button for mute/unmute.
 * Handles AudioContext blocked state gracefully.
 */
import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { audioEngine } from './AudioEngine';
import { useChessStore } from '../../store/chessStore';

export const AudioToggle: React.FC = () => {
  const [isMuted, setIsMuted] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const toggleMute = useChessStore((s) => s.toggleMute);

  useEffect(() => {
    // Initialize from audioEngine
    audioEngine.initFromStorage();
    setIsMuted(audioEngine.isMuted());
    setIsBlocked(audioEngine.isBlocked());

    // Subscribe to store changes
    const unsub = useChessStore.subscribe((state) => {
      setIsMuted(state.audio?.muted ?? audioEngine.isMuted());
      setIsBlocked(audioEngine.isBlocked());
    });

    return () => unsub();
  }, []);

  const handleClick = async () => {
    // If blocked, try to resume AudioContext on this gesture
    if (isBlocked) {
      await audioEngine.ensureContext();
      setIsBlocked(audioEngine.isBlocked());
    }

    const newMuted = toggleMute();
    setIsMuted(newMuted);
  };

  // Visible label describes the CURRENT state (what the user sees), not the action.
  // "Mute" read back as a status was ambiguous — it looked muted while sound was on.
  const visibleLabel = isBlocked ? 'Sound blocked' : isMuted ? 'Muted' : 'Sound on';
  // Accessible name describes the ACTION the button will perform.
  const actionLabel = isBlocked ? 'Try to unmute' : isMuted ? 'Unmute' : 'Mute';

  return (
    <button
      data-testid="audio-toggle"
      // Header utilities are deliberately not tab stops; the primary tab order is
      // fixture picker -> board editor -> board controls (see accessibility E2E).
      tabIndex={-1}
      onClick={handleClick}
      aria-label={actionLabel}
      aria-pressed={isMuted}
      title={`${actionLabel} sound effects`}
      className="flex items-center gap-1.5 px-2 py-1 h-8 rounded-md text-xs font-medium transition-colors cursor-pointer outline-none focus:ring-2 focus:ring-[var(--accent)]"
      style={{
        backgroundColor: isMuted || isBlocked ? 'var(--surface-2)' : 'var(--surface-1)',
        color: 'var(--text-primary)',
        border: '1px solid var(--surface-border)',
      }}
    >
      {isMuted || isBlocked ? (
        <VolumeX size={14} aria-hidden="true" />
      ) : (
        <Volume2 size={14} aria-hidden="true" />
      )}
      <span>{visibleLabel}</span>
    </button>
  );
};