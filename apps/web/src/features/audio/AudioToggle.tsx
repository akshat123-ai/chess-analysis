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

  const label = isBlocked
    ? 'Unmute (blocked)'
    : isMuted
      ? 'Unmute'
      : 'Mute';

  return (
    <button
      data-testid="audio-toggle"
      onClick={handleClick}
      aria-label={label}
      aria-pressed={isMuted}
      className="flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-colors hover:bg-gray-100 dark:hover:bg-gray-800"
      style={{
        backgroundColor: 'var(--surface)',
        color: 'var(--text)',
        border: '1px solid var(--border)',
      }}
    >
      {isMuted || isBlocked ? <VolumeX size={14} /> : <Volume2 size={14} />}
      <span>{label}</span>
    </button>
  );
};