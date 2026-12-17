import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useChessStore } from '../store/chessStore';
import { PlyNode, MoveClassification, CLASS_SYMBOLS, getCoachAdvice, CoachOutput, AnalysisVariation, ChessPosition, GameTree, promoteToMainline, promoteUp, deleteVariation, truncateFromNode, exportPgnWithAnnotations, normalizeFenKey } from '@chess/core';
import { ChevronRight, ChevronLeft, SkipBack, SkipForward, MoreHorizontal, ClipboardCopy, Download, MessageSquare } from 'lucide-react';

interface MoveSpanProps {
  testId: string;
  label: string;
  san: string;
  path: number[];
  classification?: MoveClassification | null;
  onSelect: (path: number[]) => void;
  onOpenContextMenu?: (rect: DOMRect, path: number[]) => void;
  variations?: AnalysisVariation[];
  position?: ChessPosition;
  ecoCode?: string;
  comment?: string;
  nags?: number[];
}

// Helper to get FEN for a given path
const getFenForPath = (tree: GameTree, path: number[]): string => {
  if (!tree || !tree.root) return '';
  let node = tree.root;
  for (const idx of path) {
    if (!node.children || !node.children[idx]) return '';
    node = node.children[idx];
  }
  return node.fenBefore || node.fenAfter || '';
};

// Helper to get node at a given path
const getNodeAtPath = (tree: GameTree, path: number[]): PlyNode | null => {
  if (!tree || !tree.root) return null;
  let node = tree.root;
  for (const idx of path) {
    if (!node.children || !node.children[idx]) return null;
    node = node.children[idx];
  }
  return node;
};

// NAG symbol map
const NAG_SYMBOLS = ['', '!', '?', '!!', '??', '!?', '?!'];

// NAG chip definitions (order per UI-SPEC D-18)
const NAG_CHIP_DEFS = [
  { chip: 1, glyph: '!', label: 'Good move' },
  { chip: 2, glyph: '?', label: 'Mistake' },
  { chip: 3, glyph: '!!', label: 'Brilliant' },
  { chip: 4, glyph: '??', label: 'Blunder' },
  { chip: 5, glyph: '!? ', label: 'Interesting' },
  { chip: 6, glyph: '?!', label: 'Dubious' },
];

const MoveSpan = React.memo(
  ({ testId, label, san, path, classification, onSelect, onOpenContextMenu, variations, position, ecoCode, comment, nags }: MoveSpanProps) => {
    const isSelected = useChessStore((s) => {
      const cp = s.currentPath;
      if (cp.length !== path.length) return false;
      for (let i = 0; i < cp.length; i++) if (cp[i] !== path[i]) return false;
      return true;
    });

    // Coach tooltip state
    const [showTooltip, setShowTooltip] = useState(false);
    const [coachAdvice, setCoachAdvice] = useState<CoachOutput | null>(null);
    const tooltipRef = useRef<HTMLDivElement>(null);

    // Compute coach advice when classification exists
    useEffect(() => {
      if (classification && position && variations && variations.length > 0) {
        const advice = getCoachAdvice({
          move: classification.playedUci,
          classification,
          position,
          variations,
          ecoCode,
        });
        setCoachAdvice(advice);
      } else {
        setCoachAdvice(null);
      }
    }, [classification, position, variations, ecoCode]);

    if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
      window.__renderedMoveSpans = ((window.__renderedMoveSpans || 0) + 1);
    }
    const symbol = classification ? CLASS_SYMBOLS[classification.class] || '' : '';
    const ariaLabel = classification
      ? `${label}${san} ${classification.class}${classification.provisional ? ' (provisional)' : ''}`
      : `${label}${san}`;

    const handleMouseEnter = () => {
      if (coachAdvice) {
        setShowTooltip(true);
      }
    };

    const handleMouseLeave = () => {
      setShowTooltip(false);
    };

    return (
      <span
        data-testid={testId}
        aria-label={ariaLabel}
        onClick={(e) => { e.stopPropagation(); onSelect(path); }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (onOpenContextMenu) {
            const rect = e.currentTarget.getBoundingClientRect();
            onOpenContextMenu(rect, path);
          }
        }}
        className={`relative move-span cursor-pointer inline-flex items-center justify-between w-full px-2 py-0 rounded transition-colors ${
          isSelected
            ? 'selected-move bg-[var(--accent)] text-white font-semibold shadow-xs'
            : 'hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
        tabIndex={isSelected ? 0 : -1}
        onKeyDown={(e) => {
          // Shift+F10 / ContextMenu key opens context menu
          if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
            e.preventDefault();
            if (onOpenContextMenu) {
              const rect = e.currentTarget.getBoundingClientRect();
              onOpenContextMenu(rect, path);
            }
          }
        }}
      >
        <span className="relative font-mono text-xs flex items-center gap-1">
          <span className="sr-only">{label}</span>
          {san}
          {/* Comment indicator: 4px --warning dot */}
          {comment && (
            <span style={{ display: 'inline-block', width: '4px', height: '4px', borderRadius: '50%', backgroundColor: 'var(--warning)', marginLeft: '4px', flexShrink: 0 }} />
          )}
          {/* NAG symbol after SAN */}
          {nags && nags.length > 0 && nags[0] >= 1 && nags[0] <= 6 && (
            <span className="text-[12px] font-semibold leading-none" style={{ lineHeight: '1' }}>
              {NAG_SYMBOLS[nags[0]]}
            </span>
          )}
        </span>
        {/* Kebab button - rendered for every row so the selected-move highlight
            never changes row height (layout shift), revealed only when selected */}
        <button
          data-testid={isSelected ? 'move-kebab' : undefined}
          aria-label="Move actions"
          aria-hidden={!isSelected}
          tabIndex={isSelected ? 0 : -1}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isSelected) return;
            if (onOpenContextMenu) {
              const rect = e.currentTarget.getBoundingClientRect();
              onOpenContextMenu(rect, path);
            }
          }}
          className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition ml-1 flex-shrink-0"
          style={{
            width: '26px',
            height: '26px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            visibility: isSelected ? 'visible' : 'hidden',
            pointerEvents: isSelected ? 'auto' : 'none',
          }}
        >
          <MoreHorizontal size={14} />
        </button>
        {classification && (
          <span
            data-testid={`move-class-${classification.ply}`}
            id={`class-label-${classification.ply}`}
            aria-label={`${classification.class} ${symbol}`}
            className={`text-[10px] font-semibold px-1 rounded flex items-center gap-0.5 shrink-0 ${
              classification.provisional
                ? 'border border-dashed border-amber-400 bg-amber-500/10 text-amber-400'
                : isSelected
                ? 'bg-white text-slate-900 font-bold'
                : 'bg-[var(--surface-3)] text-[var(--text-primary)]'
            }`}
          >
            <span>{classification.class}</span>
            <span>{symbol}</span>
            {classification.provisional && (
              <span
                data-testid={`provisional-badge-${classification.ply}`}
                className="text-[8px] font-normal italic opacity-90 ml-0.5"
              >
                provisional
              </span>
            )}
          </span>
        )}
        {showTooltip && coachAdvice && (
          <div
            ref={tooltipRef}
            role="tooltip"
            aria-live="polite"
            data-testid="coach-tooltip"
            className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 max-w-[280px] text-xs leading-snug"
            style={{
              background: 'var(--surface-2)',
              border: '1px solid var(--accent)',
              borderLeft: '3px solid var(--accent)',
              boxShadow: 'var(--shadow-md)',
              padding: 'var(--space-2) var(--space-3)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-primary)',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {coachAdvice.text}
            {coachAdvice.refutation && (
              <div className="mt-1 text-[11px] opacity-80 font-mono">
                {coachAdvice.refutation}
              </div>
            )}
            {coachAdvice.motif && (
              <div className="mt-1 text-[11px] opacity-70">
                Motif: {coachAdvice.motif}
              </div>
            )}
          </div>
        )}
      </span>
    );
  },
  (prev, next) => (
    prev.testId === next.testId &&
    prev.label === next.label &&
    prev.san === next.san &&
    prev.classification?.class === next.classification?.class &&
    prev.classification?.provisional === next.classification?.provisional &&
    // Comment indicator dot and NAG glyph are rendered from these props.
    prev.comment === next.comment &&
    prev.nags === next.nags &&
    prev.onSelect === next.onSelect
  )
);

interface MoveRowEntry {
  node: PlyNode;
  path: number[];
  ply?: number;
  // Derived once per tree/evaluation change (not per navigation) so that a
  // 1000-ply game does not rebuild thousands of ChessPosition objects on every
  // arrow-key step through the move list.
  position?: ChessPosition;
  variations?: AnalysisVariation[];
  classification?: MoveClassification | null;
  comment?: string;
  nags?: number[];
}

interface MoveRow {
  moveNumber: number;
  white?: MoveRowEntry;
  whiteVariations?: MoveRowEntry[];
  black?: MoveRowEntry;
  blackVariations?: MoveRowEntry[];
}

/**
 * Memoized move table. Selection is tracked per MoveSpan via the store, so this
 * subtree only re-renders when the tree/evaluations change — not on every
 * navigation step. That keeps stepping through a 1000-ply game cheap.
 */
const MoveTableBody = React.memo(
  ({
    rows,
    onSelect,
    onOpenContextMenu,
    ecoCode,
  }: {
    rows: MoveRow[];
    onSelect: (path: number[]) => void;
    onOpenContextMenu: (rect: DOMRect, path: number[]) => void;
    ecoCode?: string;
  }) => (
    <div
      data-testid="move-table"
      role="table"
      aria-label="Move list"
      className="relative w-full text-xs text-left"
    >
      <div
        role="rowgroup"
        className="sticky top-0 bg-[var(--surface-2)] text-[var(--text-secondary)] border-b border-[var(--surface-border)] select-none z-10 font-semibold text-[11px]"
      >
        <div
          role="row"
          className="grid grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)]"
        >
          <div role="columnheader" className="py-0.5 px-2 text-center text-[var(--text-muted)]">#</div>
          <div role="columnheader" className="py-0.5 px-2">White</div>
          <div role="columnheader" className="py-0.5 px-2">Black</div>
        </div>
      </div>
      <div role="rowgroup">
        {rows.map((row) => (
          <React.Fragment key={`row-${row.moveNumber}`}>
            {/*
              Rows are CSS-grid blocks (not table rows) so that
              `content-visibility: auto` (see .move-row) can skip layout and
              paint for off-screen moves. On a 1000-ply game the browser then
              only lays out the rows near the viewport, which keeps stepping
              through the game inside the paint budget.
            */}
            <div
              role="row"
              className="move-row grid grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)] border-t border-[var(--surface-border)]/40 hover:bg-[var(--surface-hover)]/50 transition-colors"
            >
              <div role="cell" className="py-0 px-2 text-center font-mono text-[11px] text-[var(--text-muted)] select-none">
                {row.moveNumber}.
              </div>
              <div role="cell" className="py-0 px-1">
                {row.white && (
                  <MoveSpan
                    testId={`move-${row.white.path.join('-')}`}
                    label={`${row.moveNumber}. `}
                    san={row.white.node.san}
                    path={row.white.path}
                    classification={row.white.classification}
                    onSelect={onSelect}
                    onOpenContextMenu={onOpenContextMenu}
                    variations={row.white.variations}
                    position={row.white.position}
                    comment={row.white.comment}
                    nags={row.white.nags}
                    ecoCode={ecoCode || undefined}
                  />
                )}
              </div>
              <div role="cell" className="py-0 px-1">
                {row.black && (
                  <MoveSpan
                    testId={`move-${row.black.path.join('-')}`}
                    label={`${row.moveNumber}... `}
                    san={row.black.node.san}
                    path={row.black.path}
                    classification={row.black.classification}
                    onSelect={onSelect}
                    onOpenContextMenu={onOpenContextMenu}
                    variations={row.black.variations}
                    position={row.black.position}
                    comment={row.black.comment}
                    nags={row.black.nags}
                    ecoCode={ecoCode || undefined}
                  />
                )}
              </div>
            </div>

            {/* White variations */}
            {row.whiteVariations?.map((v) => (
              <div
                role="row"
                key={`wvar-${v.path.join('-')}`}
                className="move-row bg-[var(--surface-2)]/40 border-l-2 border-[var(--surface-border)]"
              >
                <div role="cell" className="px-3 py-1 text-[11px] text-[var(--text-muted)] italic">
                  <span className="mr-1">( {row.moveNumber}.</span>
                  <MoveSpan
                    testId={`move-${v.path.join('-')}`}
                    label={`${row.moveNumber}. `}
                    san={v.node.san}
                    path={v.path}
                    comment={v.comment}
                    nags={v.nags}
                    onSelect={onSelect}
                    onOpenContextMenu={onOpenContextMenu}
                  />
                  <span className="ml-1">)</span>
                </div>
              </div>
            ))}

            {/* Black variations */}
            {row.blackVariations?.map((v) => (
              <div
                role="row"
                key={`bvar-${v.path.join('-')}`}
                className="move-row bg-[var(--surface-2)]/40 border-l-2 border-[var(--surface-border)]"
              >
                <div role="cell" className="px-3 py-1 text-[11px] text-[var(--text-muted)] italic">
                  <span className="mr-1">( {row.moveNumber}...</span>
                  <MoveSpan
                    testId={`move-${v.path.join('-')}`}
                    label={`${row.moveNumber}... `}
                    san={v.node.san}
                    path={v.path}
                    comment={v.comment}
                    nags={v.nags}
                    onSelect={onSelect}
                    onOpenContextMenu={onOpenContextMenu}
                  />
                  <span className="ml-1">)</span>
                </div>
              </div>
            ))}
          </React.Fragment>
        ))}
      </div>
    </div>
  )
);
MoveTableBody.displayName = 'MoveTableBody';

// Context Menu Component
const MoveContextMenu: React.FC<{
  anchorRect: DOMRect | null;
  path: number[];
  onClose: () => void;
}> = ({ anchorRect, path, onClose }) => {
  const goToPath = useChessStore((s) => s.goToPath);
  const mutateTree = useChessStore((s) => s.treeMutation.mutateTree);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Determine enable/disable state
  const lastIdx = path.length > 0 ? path[path.length - 1] : -1;
  const isMainline = lastIdx === 0;
  const canPromoteMainline = path.length > 0 && !isMainline;
  const canPromoteUp = path.length > 1;
  const canDelete = path.length > 0 && !isMainline;
  const canTruncate = path.length > 0;

  // Check if target node has children
  const nodeHasChildren = useMemo(() => {
    try {
      const store = useChessStore.getState();
      let node = store.tree.root;
      for (const idx of path) {
        if (!node.children || !node.children[idx]) return false;
        node = node.children[idx];
      }
      return node.children.length > 0;
    } catch {
      return false;
    }
  }, [path]);

  const handlePromoteMainline = () => {
    if (!canPromoteMainline) return;
    mutateTree((t) => promoteToMainline(t, path));
    onClose();
    goToPath(path);
  };

  const handlePromoteUp = () => {
    if (!canPromoteUp) return;
    mutateTree((t) => promoteUp(t, path));
    onClose();
    goToPath(path.slice(0, -1));
  };

  const handleDeleteVariation = () => {
    if (!canDelete) return;
    onClose();
    // Dispatch event to open confirm popover
    window.dispatchEvent(new CustomEvent('movelist-confirm', {
      detail: { action: 'deleteVariation', path, trigger: 'context-menu' }
    }));
  };

  const handleTruncate = () => {
    if (!canTruncate || !nodeHasChildren) return;
    onClose();
    window.dispatchEvent(new CustomEvent('movelist-confirm', {
      detail: { action: 'truncateFromNode', path, trigger: 'context-menu' }
    }));
  };

  // Position menu
  const menuStyle: React.CSSProperties = anchorRect ? {
    position: 'fixed',
    top: Math.min(anchorRect.bottom + 4, window.innerHeight - 200),
    left: Math.min(anchorRect.left, window.innerWidth - 240),
    zIndex: 40, // var(--z-dropdown)
  } : { display: 'none' };

  return (
    <div
      data-testid="move-context-menu"
      role="menu"
      style={{
        ...menuStyle,
        background: 'var(--surface-1)',
        border: '1px solid var(--surface-border)',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-xl)',
        padding: '4px',
        minWidth: '180px',
        maxWidth: '240px',
        animation: 'gsd-fade-in-scale 150ms ease-out forwards',
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          onClose();
          triggerRef.current?.focus();
        }
      }}
    >
      {/* Promote to mainline */}
      <button
        data-testid="menu-promote-mainline"
        role="menuitem"
        disabled={!canPromoteMainline}
        aria-disabled={!canPromoteMainline}
        title={canPromoteMainline ? '' : 'Already the mainline'}
        onClick={handlePromoteMainline}
        style={{
          width: '100%',
          height: '32px',
          padding: '0 8px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '14px',
          fontWeight: 400,
          color: 'var(--text-primary)',
          background: 'transparent',
          border: 'none',
          borderRadius: 'var(--radius-sm)',
          cursor: canPromoteMainline ? 'pointer' : 'not-allowed',
          opacity: canPromoteMainline ? 1 : 0.5,
          textAlign: 'left',
        }}
      >
        <ChevronRight size={14} style={{ transform: 'rotate(-90deg)' }} />
        <span>Promote to mainline</span>
      </button>

      {/* Promote up one level */}
      <button
        data-testid="menu-promote-up"
        role="menuitem"
        disabled={!canPromoteUp}
        aria-disabled={!canPromoteUp}
        title={canPromoteUp ? '' : 'Cannot move above the first move'}
        onClick={handlePromoteUp}
        style={{
          width: '100%',
          height: '32px',
          padding: '0 8px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '14px',
          fontWeight: 400,
          color: 'var(--text-primary)',
          background: 'transparent',
          border: 'none',
          borderRadius: 'var(--radius-sm)',
          cursor: canPromoteUp ? 'pointer' : 'not-allowed',
          opacity: canPromoteUp ? 1 : 0.5,
          textAlign: 'left',
        }}
      >
        <ChevronRight size={14} style={{ transform: 'rotate(-90deg)' }} />
        <span>Promote up one level</span>
      </button>

      {/* Separator */}
      <div style={{ height: '1px', background: 'var(--surface-border)', margin: '4px 0' }} />

      {/* Delete variation */}
      <button
        data-testid="menu-delete-variation"
        role="menuitem"
        disabled={!canDelete}
        aria-disabled={!canDelete}
        title={canDelete ? '' : 'Cannot delete the mainline'}
        onClick={handleDeleteVariation}
        style={{
          width: '100%',
          height: '32px',
          padding: '0 8px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '14px',
          fontWeight: 400,
          color: canDelete ? 'var(--danger)' : 'var(--text-disabled)',
          background: 'transparent',
          border: 'none',
          borderRadius: 'var(--radius-sm)',
          cursor: canDelete ? 'pointer' : 'not-allowed',
          opacity: canDelete ? 1 : 0.5,
          textAlign: 'left',
        }}
      >
        <MoreHorizontal size={14} />
        <span>Delete variation</span>
      </button>

      {/* Truncate from here */}
      <button
        data-testid="menu-truncate"
        role="menuitem"
        disabled={!canTruncate || !nodeHasChildren}
        aria-disabled={!canTruncate || !nodeHasChildren}
        title={canTruncate && nodeHasChildren ? '' : 'No moves to remove'}
        onClick={handleTruncate}
        style={{
          width: '100%',
          height: '32px',
          padding: '0 8px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '14px',
          fontWeight: 400,
          color: (canTruncate && nodeHasChildren) ? 'var(--danger)' : 'var(--text-disabled)',
          background: 'transparent',
          border: 'none',
          borderRadius: 'var(--radius-sm)',
          cursor: (canTruncate && nodeHasChildren) ? 'pointer' : 'not-allowed',
          opacity: (canTruncate && nodeHasChildren) ? 1 : 0.5,
          textAlign: 'left',
        }}
      >
        <Download size={14} />
        <span>Truncate from here</span>
      </button>
    </div>
  );
};

// Confirm Popover Component
const ConfirmPopover: React.FC<{
  action: 'deleteVariation' | 'truncateFromNode';
  path: number[];
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ action, path, onConfirm, onCancel }) => {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onCancel]);

  const title = action === 'deleteVariation' ? 'Delete variation?' : 'Truncate from here?';
  const bodyText = action === 'deleteVariation'
    ? 'Delete this variation? Its continuations are removed. You can undo for 8 seconds.'
    : 'Remove all moves after this position? You can undo for 8 seconds.';

  return (
    <div
      data-testid="move-confirm-popover"
      role="alertdialog"
      aria-modal="false"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      style={{
        position: 'fixed',
        bottom: 'calc(var(--space-4) + 26px)',
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'var(--surface-1)',
        border: '1px solid var(--surface-border)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-lg)',
        padding: '12px',
        maxWidth: '280px',
        // Stacks above the undo toast (z 150): both are fixed to the bottom
        // center, and the toast must never swallow clicks meant for the
        // destructive-action confirm dialog.
        zIndex: 160,
        animation: 'gsd-fade-in-rise 150ms ease-out forwards',
      }}
    >
      <h3 id="confirm-title" style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 4px 0' }}>
        {title}
      </h3>
      <p id="confirm-body" style={{ fontSize: '12px', fontWeight: 400, color: 'var(--text-secondary)', margin: '0 0 12px 0' }}>
        {bodyText}
      </p>
      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
        <button
          data-testid="move-confirm-cancel"
          ref={cancelRef}
          onClick={onCancel}
          style={{
            height: '32px',
            padding: '0 12px',
            fontSize: '14px',
            fontWeight: 400,
            color: 'var(--text-secondary)',
            background: 'transparent',
            border: '1px solid var(--surface-border)',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
        <button
          data-testid="move-confirm-accept"
          onClick={onConfirm}
          style={{
            height: '32px',
            padding: '0 12px',
            fontSize: '14px',
            fontWeight: 600,
            color: '#fff',
            background: 'var(--danger-hover)',
            border: 'none',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
          }}
        >
          {action === 'deleteVariation' ? 'Delete' : 'Truncate'}
        </button>
      </div>
    </div>
  );
};

// Undo Toast Component
const UndoToast: React.FC = () => {
  const undoSnapshot = useChessStore((s) => s.treeMutation.undoSnapshot);
  const undoTreeMutation = useChessStore((s) => s.treeMutation.undoTreeMutation);
  const [visible, setVisible] = useState(false);
  const [remaining, setRemaining] = useState(8000);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pausedRef = useRef(false);
  const startTimeRef = useRef(0);

  useEffect(() => {
    if (undoSnapshot !== null && !visible) {
      setVisible(true);
      setRemaining(8000);
      startTimeRef.current = Date.now();
    }
  }, [undoSnapshot, visible]);

  useEffect(() => {
    if (!visible) return;

    const pauseTimer = () => { pausedRef.current = true; };
    const resumeTimer = () => {
      if (pausedRef.current) {
        pausedRef.current = false;
        startTimeRef.current += Date.now() - startTimeRef.current;
      }
    };

    const toastEl = document.querySelector('[data-testid="undo-toast"]');
    if (toastEl) {
      toastEl.addEventListener('mouseenter', pauseTimer);
      toastEl.addEventListener('mouseleave', resumeTimer);
      toastEl.addEventListener('focusin', pauseTimer);
      toastEl.addEventListener('focusout', resumeTimer);
    }

    return () => {
      if (toastEl) {
        toastEl.removeEventListener('mouseenter', pauseTimer);
        toastEl.removeEventListener('mouseleave', resumeTimer);
        toastEl.removeEventListener('focusin', pauseTimer);
        toastEl.removeEventListener('focusout', resumeTimer);
      }
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;

    const tick = () => {
      const elapsed = Date.now() - startTimeRef.current;
      const remaining = Math.max(0, 8000 - elapsed);
      setRemaining(remaining);
      if (remaining <= 0) {
        setVisible(false);
        return;
      }
      timerRef.current = setTimeout(tick, 100);
    };

    timerRef.current = setTimeout(tick, 100);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [visible]);

  const handleUndo = () => {
    undoTreeMutation();
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      data-testid="undo-toast"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      style={{
        position: 'fixed',
        bottom: 'calc(var(--space-4) + 26px)',
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'var(--surface-2)',
        border: '1px solid var(--surface-border)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--shadow-lg)',
        padding: '8px 12px',
        maxWidth: '360px',
        zIndex: 150,
        animation: 'gsd-slide-up 150ms ease-out forwards',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <span style={{ fontSize: '14px', fontWeight: 400, color: 'var(--text-primary)' }}>
          Action performed — you can undo it
        </span>
        <button
          data-testid="undo-toast-action"
          onClick={handleUndo}
          style={{
            height: '32px',
            padding: '0 12px',
            fontSize: '14px',
            fontWeight: 600,
            color: 'var(--primary-fg)',
            background: 'var(--primary)',
            border: 'none',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          Undo
        </button>
      </div>
    </div>
  );
};

export const MoveList: React.FC = () => {
  const tree = useChessStore((s) => s.tree);
  const currentPath = useChessStore((s) => s.currentPath);
  const goToPath = useChessStore((s) => s.goToPath);
  const classifications = useChessStore((s) => s.classification);
  const evaluationsByFen = useChessStore((s) => s.evaluationsByFen);
  const ecoCode = useChessStore((s) => s.ecoCode);
  const annotationsByFen = useChessStore((s) => s.annotations.annotationsByFen);
  const [showLegend, setShowLegend] = useState(false);
  const legendBtnRef = useRef<HTMLButtonElement>(null);

  // Context menu state
  const [contextMenuState, setContextMenuState] = useState<{
    anchorRect: DOMRect | null;
    path: number[];
  } | null>(null);

  // Comment inspector state
  const [commentExpanded, setCommentExpanded] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const commentTextareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Collapse comment and save any pending text
  const collapseComment = useCallback(() => {
    flushPendingCommentSave();
    if (commentDraft) {
      const store = useChessStore.getState();
      store.annotations.setComment(currentPath, commentDraft);
    }
    setCommentExpanded(false);
    setCommentDraft('');
  }, [commentDraft, currentPath]);

  // Flush pending debounce save immediately
  const flushPendingCommentSave = useCallback(() => {
    if (pendingSaveRef.current) {
      clearTimeout(pendingSaveRef.current);
      pendingSaveRef.current = null;
    }
    if (commentDraft && currentPath.length > 0) {
      const store = useChessStore.getState();
      store.annotations.setComment(currentPath, commentDraft);
      setCommentDraft('');
    }
  }, [commentDraft, currentPath]);

  // Schedule debounced autosave (500ms)
  const scheduleCommentSave = useCallback((text: string) => {
    if (pendingSaveRef.current) {
      clearTimeout(pendingSaveRef.current);
    }
    pendingSaveRef.current = setTimeout(() => {
      pendingSaveRef.current = null;
      if (text && currentPath.length > 0) {
        const store = useChessStore.getState();
        store.annotations.setComment(currentPath, text);
        setCommentDraft('');
      }
    }, 500);
  }, [currentPath]);

  // Track selected node comment to decide initial expanded state
  const selectedNodeComment = useChessStore((state) => {
    try {
      let current = state.tree.root;
      for (let i = 0; i < currentPath.length; i++) {
        const childIdx = currentPath[i];
        if (!current.children || !current.children[childIdx]) return undefined;
        current = current.children[childIdx];
      }
      return current.comment;
    } catch {
      return undefined;
    }
  });

  // Reset comment state when path changes; auto-expand if new move has a comment
  useEffect(() => {
    flushPendingCommentSave();
    if (currentPath.length === 0) {
      setCommentExpanded(false);
      setCommentDraft('');
      return;
    }
    // Auto-expand only if the new move has no existing comment (preserves Draft state)
    if (selectedNodeComment === undefined) {
      setCommentExpanded(false);
      setCommentDraft('');
    } else {
      // New move has a comment — expand so user can see/edit it
      setCommentExpanded(true);
      setCommentDraft(selectedNodeComment || '');
    }
  }, [currentPath.join(',')]);

  // Confirm popover state
  const [confirmState, setConfirmState] = useState<{
    action: 'deleteVariation' | 'truncateFromNode';
    path: number[];
  } | null>(null);

  // PGN copy busy state
  const [pgnCopyBusy, setPgnCopyBusy] = useState(false);
  const [clipboardError, setClipboardError] = useState<string | null>(null);
  const clipboardTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Escape key closes the legend disclosure and restores focus to the toggle button
  useEffect(() => {
    if (!showLegend) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setShowLegend(false);
        legendBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [showLegend]);

  // Close context menu on outside click. Pointer events that originate inside
  // the menu itself must be ignored: the browser fires pointerdown before the
  // button's click, so unmounting the menu on that pointerdown would swallow
  // every mouse click on a menu item.
  useEffect(() => {
    if (!contextMenuState) return;
    const handleClick = (e: Event) => {
      const target = e.target as Element | null;
      if (target && typeof target.closest === 'function' && target.closest('[data-testid="move-context-menu"]')) {
        return;
      }
      setContextMenuState(null);
    };
    // Use setTimeout to allow the originating click to propagate first
    const timer = setTimeout(() => {
      window.addEventListener('pointerdown', handleClick);
    }, 0);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointerdown', handleClick);
    };
  }, [contextMenuState]);

  // Handle context menu opening from MoveSpan
  const handleOpenContextMenu = useCallback((rect: DOMRect, path: number[]) => {
    setContextMenuState({ anchorRect: rect, path });
  }, []);

  // Handle confirm events from context menu destructive actions
  useEffect(() => {
    const handleConfirm = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { action, path } = customEvent.detail;
      if (action && path) {
        setConfirmState({ action, path });
      }
    };
    window.addEventListener('movelist-confirm', handleConfirm as EventListener);
    return () => window.removeEventListener('movelist-confirm', handleConfirm as EventListener);
  }, []);

  const handleSelect = React.useCallback(
    (path: number[]) => {
      goToPath(path);
    },
    [goToPath]
  );

  // Auto-scroll the currently selected move into view
  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      const container = document.querySelector('[data-testid="move-list"]');
      const selectedEl = container?.querySelector('.selected-move') as HTMLElement | null;
      if (container && selectedEl && typeof selectedEl.scrollIntoView === 'function') {
        const cRect = container.getBoundingClientRect();
        const eRect = selectedEl.getBoundingClientRect();
        if (eRect.top < cRect.top || eRect.bottom > cRect.bottom) {
          selectedEl.scrollIntoView({ block: 'nearest', behavior: 'auto' });
        }
      }
    });
    return () => cancelAnimationFrame(frameId);
  }, [currentPath]);

  const treeRef = useRef(tree);
  treeRef.current = tree;
  const currentPathRef = useRef(currentPath);
  currentPathRef.current = currentPath;
  const goToPathRef = useRef(goToPath);
  goToPathRef.current = goToPath;

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;

      // Yield ArrowLeft/ArrowRight to ReviewPanel when Review Mode is active (D-13)
      const reviewMode = useChessStore.getState().reviewMode;
      if (reviewMode.active && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;

      if (
        e.target instanceof HTMLElement &&
        (e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target.getAttribute('data-testid') === 'eval-graph' ||
          Boolean(e.target.closest('[data-testid="eval-graph"]')))
      ) {
        return;
      }

      const cp = currentPathRef.current;
      const tr = treeRef.current;
      const gtp = goToPathRef.current;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (cp.length > 0) gtp(cp.slice(0, -1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        let node = tr.root;
        for (const idx of cp) node = node.children[idx];
        if (node.children.length > 0) gtp([...cp, 0]);
      } else if (e.key === 'Home') {
        e.preventDefault();
        gtp([]);
      } else if (e.key === 'End') {
        e.preventDefault();
        let node = tr.root;
        const p: number[] = [];
        while (node.children.length > 0) {
          p.push(0);
          node = node.children[0];
        }
        gtp(p);
      } else if (e.key === 'ArrowUp') {
        if (cp.length > 0) {
          const lastIdx = cp[cp.length - 1];
          if (lastIdx > 0) {
            gtp([...cp.slice(0, -1), lastIdx - 1]);
          }
        }
      } else if (e.key === 'ArrowDown') {
        if (cp.length > 0) {
          let node = tr.root;
          for (let i = 0; i < cp.length - 1; i++) node = node.children[cp[i]];
          const lastIdx = cp[cp.length - 1];
          if (lastIdx + 1 < node.children.length) {
            gtp([...cp.slice(0, -1), lastIdx + 1]);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Transform game tree into paired move rows. Per-move derived data (position,
  // variations, classification) is built here so re-renders caused by selection
  // changes stay cheap regardless of game length.
  const rows = useMemo(() => {
    if (!tree || !tree.root || tree.root.children.length === 0) return [];

    const classify = new Map<number, MoveClassification>();
    for (const c of classifications || []) classify.set(c.ply, c);

    const withDerived = (entry: { node: PlyNode; path: number[]; ply?: number }): MoveRowEntry => {
      const fen = getFenForPath(tree, entry.path);
      let position: ChessPosition | undefined;
      if (fen) {
        try {
          position = ChessPosition.fromFen(fen);
        } catch {
          position = undefined;
        }
      }
      return {
        ...entry,
        position,
        variations: fen ? evaluationsByFen[fen]?.variations : undefined,
        classification: entry.ply !== undefined ? classify.get(entry.ply) ?? null : undefined,
        comment: entry.node.comment,
        nags: entry.node.nags,
      };
    };

    const result: MoveRow[] = [];
    let current = tree.root;
    let currPath: number[] = [];
    let plyCounter = 0;

    while (current.children.length > 0) {
      const whiteChild = current.children[0];
      const whitePath = [...currPath, 0];
      plyCounter++;
      const whitePly = plyCounter;
      const whiteVariations = current.children.slice(1).map((v, i) => ({
        node: v,
        path: [...currPath, i + 1],
      }));

      let blackData: { node: PlyNode; path: number[]; ply: number } | undefined;
      let blackVariations: { node: PlyNode; path: number[] }[] | undefined;

      current = whiteChild;
      currPath = whitePath;

      if (current.children.length > 0) {
        const blackChild = current.children[0];
        const blackPath = [...currPath, 0];
        plyCounter++;
        const blackPly = plyCounter;
        blackVariations = current.children.slice(1).map((v, i) => ({
          node: v,
          path: [...currPath, i + 1],
        }));

        blackData = {
          node: blackChild,
          path: blackPath,
          ply: blackPly,
        };

        current = blackChild;
        currPath = blackPath;
      }

      result.push({
        moveNumber: whiteChild.moveNumber,
        white: withDerived({ node: whiteChild, path: whitePath, ply: whitePly }),
        whiteVariations: whiteVariations.length > 0 ? whiteVariations.map(withDerived) : undefined,
        black: blackData ? withDerived(blackData) : undefined,
        blackVariations: blackVariations && blackVariations.length > 0 ? blackVariations.map(withDerived) : undefined,
      });
    }

    return result;
  }, [tree, evaluationsByFen, classifications]);

  const totalPlies = useMemo(() => {
    if (!tree || !tree.root) return 0;
    let plies = 0;
    let curr = tree.root;
    while (curr.children && curr.children.length > 0) {
      plies++;
      curr = curr.children[0];
    }
    return plies;
  }, [tree]);

  // PGN export
  const pgnText = useMemo(() => {
    try {
      return exportPgnWithAnnotations(tree, annotationsByFen);
    } catch {
      return '';
    }
  }, [tree, annotationsByFen]);

  const handleCopyPgn = async () => {
    if (totalPlies === 0 || !pgnText) return;
    setPgnCopyBusy(true);
    setClipboardError(null);
    try {
      await navigator.clipboard.writeText(pgnText);
      // Show success toast briefly
      setTimeout(() => setPgnCopyBusy(false), 2000);
    } catch {
      setClipboardError('Clipboard blocked. Use Download .pgn instead.');
      if (clipboardTimeoutRef.current) clearTimeout(clipboardTimeoutRef.current);
      clipboardTimeoutRef.current = setTimeout(() => setClipboardError(null), 6000);
    } finally {
      setPgnCopyBusy(false);
    }
  };

  const handleDownloadPgn = () => {
    if (totalPlies === 0 || !pgnText) return;

    // Sanitize filename from headers
    const whiteName = (tree.headers.White || 'White').replace(/[^A-Za-z0-9-]/g, '').slice(0, 24) || 'White';
    const blackName = (tree.headers.Black || 'Black').replace(/[^A-Za-z0-9-]/g, '').slice(0, 24) || 'Black';
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const filename = `${whiteName}-${blackName}-${dateStr}.pgn`;

    const blob = new Blob([pgnText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Confirm handlers
  const handleConfirmAction = () => {
    if (!confirmState) return;
    const { action, path } = confirmState;
    const store = useChessStore.getState();
    store.treeMutation.mutateTree((t) => {
      if (action === 'deleteVariation') return deleteVariation(t, path);
      if (action === 'truncateFromNode') return truncateFromNode(t, path);
      return t;
    });
    setConfirmState(null);
  };

  const handleCancelConfirm = () => {
    setConfirmState(null);
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-xl overflow-hidden shadow-md">
      {/* Header */}
      <div className="bg-[var(--surface-2)] px-3 py-1.5 border-b border-[var(--surface-border)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Move History</h2>
          <span data-testid="move-list-header-count" className="text-[11px] font-mono text-[var(--text-muted)]">
            {totalPlies === 1 ? '1 ply' : `${totalPlies} plies`}
          </span>
        </div>

        {/* PGN Toolbar Buttons */}
        <div className="flex items-center gap-1">
          <button
            data-testid="copy-pgn-btn"
            aria-label="Copy PGN to clipboard"
            title={totalPlies === 0 ? 'Load a game to export PGN' : 'Copy PGN'}
            disabled={totalPlies === 0 || pgnCopyBusy}
            aria-busy={pgnCopyBusy || undefined}
            aria-disabled={totalPlies === 0 || pgnCopyBusy}
            tabIndex={-1}
            onClick={handleCopyPgn}
            className={`h-7 w-7 inline-flex items-center justify-center rounded-md transition cursor-pointer ${
              totalPlies === 0 || pgnCopyBusy
                ? 'text-[var(--text-disabled)] bg-transparent'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
            }`}
          >
            <ClipboardCopy size={14} />
          </button>
          <button
            data-testid="download-pgn-btn"
            aria-label="Download PGN file"
            title={totalPlies === 0 ? 'Load a game to export PGN' : 'Download .pgn'}
            disabled={totalPlies === 0}
            aria-disabled={totalPlies === 0}
            tabIndex={-1}
            onClick={handleDownloadPgn}
            className={`h-7 w-7 inline-flex items-center justify-center rounded-md transition cursor-pointer ${
              totalPlies === 0
                ? 'text-[var(--text-disabled)] bg-transparent'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
            }`}
          >
            <Download size={14} />
          </button>
          <button
            ref={legendBtnRef}
            type="button"
            data-testid="toggle-legend-btn"
            tabIndex={0}
            aria-expanded={showLegend}
            aria-controls="classification-legend"
            onClick={() => setShowLegend((prev) => !prev)}
            className={`px-2 py-0.5 rounded text-[11px] font-medium border transition cursor-pointer focus:outline-2 focus:outline-[var(--accent)] focus:outline-offset-1 focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
              showLegend
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--surface-border)]'
            }`}
          >
            Legend
          </button>
        </div>
      </div>

      {/* Classification Legend (Collapsible disclosure, closed by default) */}
      <div
        id="classification-legend"
        data-testid="classification-legend"
        role="region"
        aria-label="Classification legend"
        className={`px-3 py-1.5 border-b border-[var(--surface-border)] bg-[var(--surface-2)] text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-1.5 shrink-0 ${
          showLegend ? 'flex' : 'hidden'
        }`}
        style={{ display: showLegend ? 'flex' : 'none' }}
      >
        <span className="font-semibold text-[var(--text-primary)] mr-1">Legend:</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-emerald-800 dark:text-emerald-400 font-medium text-[11px]">★ Best</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-blue-700 dark:text-blue-400 font-medium text-[11px]">! Great</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-teal-800 dark:text-teal-400 font-medium text-[11px]">✓ Excellent</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 font-medium text-[11px]">+ Good</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-amber-800 dark:text-amber-300 font-medium text-[11px]">⁈ Inaccuracy</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-orange-800 dark:text-orange-400 font-medium text-[11px]">? Mistake</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-red-700 dark:text-red-400 font-medium text-[11px]">⁇ Blunder</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-purple-700 dark:text-purple-400 font-medium text-[11px]">✕ Missed Win</span>
        <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-dashed border-amber-600/80 dark:border-amber-400/80 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[10px] ml-1">
          dashed = provisional
        </span>
      </div>

      {/* Move List Content */}
      <div
        data-testid="move-list"
        data-scroll-region="true"
        tabIndex={0}
        aria-label="Move list"
        className="flex-1 overflow-y-auto min-h-0 text-[var(--text-primary)] bg-[var(--surface-1)] outline-none"
      >
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-6 text-center text-[var(--text-muted)]">
            <p className="text-xs font-medium" data-testid="move-list-empty-state">
              No moves yet. Play a move or load a game.
            </p>
          </div>
        ) : (
          <MoveTableBody
            rows={rows}
            onSelect={handleSelect}
            onOpenContextMenu={handleOpenContextMenu}
            ecoCode={ecoCode || undefined}
          />
        )}
      </div>

      {/* Selected-Move Inspector Strip (32px collapsed, hidden when no move selected) */}
      {currentPath.length > 0 && (
        <div
          data-testid="move-inspector"
          role="region"
          aria-label="Selected move annotations"
          className="move-inspector-strip border-t border-[var(--surface-border)] bg-[var(--surface-2)] shrink-0 overflow-hidden"
          style={{ maxHeight: commentExpanded ? '172px' : '32px' }}
        >
          {/* Collapsed row: label · Comment button · NAG chips */}
          <div className="h-8 flex items-center px-3 gap-2">
            {/* Move label */}
            <span className="font-mono text-[12px] font-semibold text-[var(--text-secondary)] truncate max-w-[72px]" title={(() => {
              const node = getNodeAtPath(tree, currentPath);
              return node ? node.san : '';
            })()}>
              {(() => {
                const node = getNodeAtPath(tree, currentPath);
                return node ? `${node.san}` : '';
              })()}
            </span>

            {/* Comment button */}
            <button
              data-testid="move-inspector-comment-btn"
              aria-label={selectedNodeComment ? 'Edit comment' : 'Add comment'}
              aria-expanded={commentExpanded}
              onClick={() => setCommentExpanded((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[12px] transition cursor-pointer shrink-0 ${
                commentExpanded
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              <MessageSquare size={14} />
              <span>Comment</span>
            </button>

            {/* Spacer */}
            <div className="flex-1" />

            {/* NAG chips */}
            {NAG_CHIP_DEFS.map(({ chip, glyph, label }) => {
              const node = getNodeAtPath(tree, currentPath);
              const currentNags = node?.nags || [];
              const isNagSelected = currentNags.includes(chip);

              return (
                <button
                  key={chip}
                  data-testid={`nag-chip-${chip}`}
                  aria-label={label}
                  aria-pressed={isNagSelected}
                  title={label}
                  onClick={() => {
                    const store = useChessStore.getState();
                    if (isNagSelected) {
                      // Remove NAG (max one per move)
                      store.treeMutation.mutateTree((t) => {
                        function build(curr: PlyNode, idx: number): PlyNode {
                          if (idx === currentPath.length) {
                            return { ...curr, nags: undefined };
                          }
                          const childIdx = currentPath[idx];
                          const clonedChildren = [...curr.children];
                          clonedChildren[childIdx] = build(curr.children[childIdx], idx + 1);
                          return { ...curr, children: clonedChildren };
                        }
                        return { ...t, root: build(t.root, 0) };
                      });
                    } else {
                      // Set NAG (replaces any existing one)
                      store.annotations.setNag(currentPath, chip);
                    }
                  }}
                  className={`w-[22px] h-[22px] flex items-center justify-center rounded text-[12px] font-semibold font-mono transition cursor-pointer shrink-0 ${
                    isNagSelected
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {glyph}
                </button>
              );
            })}
          </div>

          {/* Expanded comment textarea */}
          {commentExpanded && (
            <div className="px-3 pb-2 flex flex-col gap-1.5">
              <textarea
                ref={commentTextareaRef}
                data-testid="move-inspector-textarea"
                aria-label="Move comment"
                placeholder="Add a comment…"
                rows={3}
                value={commentDraft}
                onChange={(e) => {
                  setCommentDraft(e.target.value);
                  scheduleCommentSave(e.target.value);
                }}
                onBlur={() => {
                  // Autosave on blur
                  const store = useChessStore.getState();
                  store.annotations.setComment(currentPath, commentDraft);
                  flushPendingCommentSave();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    collapseComment();
                  }
                }}
                className="w-full bg-[var(--surface-2)] border border-[var(--surface-border)] rounded-md px-2 py-2 text-[14px] leading-normal text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)] resize-y min-h-[66px] max-h-[110px] overflow-y-auto"
                style={{ padding: '8px' }}
              />
              <div className="flex items-center gap-2 justify-end">
                {selectedNodeComment && (
                  <button
                    data-testid="move-inspector-clear"
                    onClick={() => {
                      const store = useChessStore.getState();
                      store.annotations.setComment(currentPath, '');
                      setCommentDraft('');
                    }}
                    className="px-2 py-0.5 rounded text-[12px] text-[var(--danger)] hover:bg-[var(--surface-hover)] transition cursor-pointer"
                  >
                    Clear comment
                  </button>
                )}
                <button
                  data-testid="move-inspector-done"
                  onClick={collapseComment}
                  className="px-2 py-0.5 rounded text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Navigation Footer */}
      <div className="bg-[var(--surface-2)] px-3 py-1.5 border-t border-[var(--surface-border)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1">
          <button
            data-testid="nav-first"
            aria-label="First move"
            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            onClick={() => goToPath([])}
            title="First move (Home)"
          >
            <SkipBack size={15} />
          </button>
          <button
            data-testid="nav-prev"
            aria-label="Previous move"
            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            onClick={() => {
              if (currentPath.length > 0) goToPath(currentPath.slice(0, -1));
            }}
            title="Previous move (Left Arrow)"
          >
            <ChevronLeft size={15} />
          </button>
        </div>

        <div
          data-testid="nav-counter"
          aria-label={`ply ${currentPath.length} / ${totalPlies}`}
          className="flex items-center justify-center px-2 py-0.5 rounded-md bg-[var(--surface-3)] border border-[var(--surface-border)] shadow-xs text-xs font-mono font-bold text-[var(--text-primary)] tabular-nums select-none"
        >
          <span>ply&nbsp;</span>
          <span
            data-testid="current-ply"
            className="text-xs font-mono font-bold text-[var(--text-primary)] tabular-nums select-none"
          >
            {currentPath.length}
          </span>
          <span>&nbsp;/&nbsp;{totalPlies}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            data-testid="nav-next"
            aria-label="Next move"
            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            onClick={() => {
              let node = tree.root;
              for (const idx of currentPath) node = node.children[idx];
              if (node.children.length > 0) goToPath([...currentPath, 0]);
            }}
            title="Next move (Right Arrow)"
          >
            <ChevronRight size={15} />
          </button>
          <button
            data-testid="nav-last"
            aria-label="Last move"
            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            onClick={() => {
              let node = tree.root;
              const p: number[] = [];
              while (node.children.length > 0) {
                p.push(0);
                node = node.children[0];
              }
              goToPath(p);
            }}
            title="Last move (End)"
          >
            <SkipForward size={15} />
          </button>
        </div>
      </div>

      {/* Context Menu */}
      {contextMenuState && (
        <>
          <MoveContextMenu
            anchorRect={contextMenuState.anchorRect}
            path={contextMenuState.path}
            onClose={() => setContextMenuState(null)}
          />
          {/* Click-through overlay to close menu */}
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 39,
              pointerEvents: 'auto',
            }}
            onClick={() => setContextMenuState(null)}
          />
        </>
      )}

      {/* Confirm Popover */}
      {confirmState && (
        <ConfirmPopover
          action={confirmState.action}
          path={confirmState.path}
          onConfirm={handleConfirmAction}
          onCancel={handleCancelConfirm}
        />
      )}

      {/* Undo Toast */}
      <UndoToast />
    </div>
  );
};
