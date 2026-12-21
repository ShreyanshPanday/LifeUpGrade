import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GripHorizontal, EyeOff, Maximize2, Minimize2 } from 'lucide-react';
import type { TileLayoutItem, TileType } from '../types';
import { compactLayout, DESKTOP_COLS, getMaxRow, TABLET_COLS, updateTileRect } from '../utils/gridLayout';

export const TILE_META: Record<TileType, { title: string; subtitle: string; icon: string }> = {
  compound: { title: '1% Compound Growth', subtitle: '37.78× in a year curve', icon: '📈' },
  scorecard: { title: 'Habit Scorecard', subtitle: 'Daily + / = / − tally', icon: '⚖️' },
  location: { title: 'Auto-Detect Place', subtitle: '100–200m geofence & manual', icon: '📍' },
  habits: { title: 'Daily Habits', subtitle: 'Build positive routines', icon: '✨' },
  tasks: { title: 'Tasks & Priorities', subtitle: 'Daily manager with scorecard', icon: '✅' },
  timer: { title: 'Focus Timer', subtitle: 'Track live activity time', icon: '⏱️' },
  timeChart: { title: 'Time Horizon Pulse', subtitle: 'Quick category breakdown', icon: '📊' },
  wrapup: { title: 'Day Wrap-Up AI', subtitle: 'Reflect & confirm updates', icon: '🌙' },
  reminders: { title: 'Smart Reminders', subtitle: 'Time, place, or both', icon: '🔔' },
  badHabits: { title: 'Habits to Break', subtitle: 'Clean streaks & replacements', icon: '🛡️' },
  identity: { title: 'Identity Votes', subtitle: 'Who you are becoming', icon: '🧭' },
  notes: { title: 'Quick Scratchpad', subtitle: 'Free-form daily note', icon: '📝' },
};

const ROW_HEIGHT = 112;
const GAP = 14;

interface DragState {
  id: TileType;
  mode: 'move' | 'resize';
  startX: number;
  startY: number;
  origRect: { x: number; y: number; w: number; h: number };
  dx: number;
  dy: number;
  previewRect: { x: number; y: number; w: number; h: number };
}

interface TileGridProps {
  tiles: TileLayoutItem[];
  editMode: boolean;
  onChangeTiles: (next: TileLayoutItem[]) => void;
  renderTile: (id: TileType, size: { w: number; h: number }) => React.ReactNode;
}

export const TileGrid: React.FC<TileGridProps> = ({
  tiles,
  editMode,
  onChangeTiles,
  renderTile,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(1100);
  const [drag, setDrag] = useState<DragState | null>(null);
  const tilesRef = useRef(tiles);
  tilesRef.current = tiles;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const next = Math.round(el.clientWidth || 1000);
      setContainerWidth((prev) => (Math.abs(prev - next) >= 4 ? next : prev));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cols = containerWidth < 640 ? 1 : containerWidth < 1024 ? TABLET_COLS : DESKTOP_COLS;
  const colWidth = cols === 1 ? containerWidth : (containerWidth - GAP * (cols - 1)) / cols;

  // Compact display layout for current viewport without mutating user's desktop layout when on narrow screens
  const displayTiles = useMemo(() => {
    const vis = tiles.filter((t) => t.visible);
    if (cols === DESKTOP_COLS) {
      return compactLayout(vis, DESKTOP_COLS).filter((t) => t.visible);
    }
    return compactLayout(vis, cols).filter((t) => t.visible);
  }, [tiles, cols]);

  const maxRow = Math.max(2, getMaxRow(displayTiles) + (drag ? 1 : 0));
  const totalHeight = maxRow * ROW_HEIGHT + Math.max(0, maxRow - 1) * GAP;

  const startInteraction = (
    e: React.PointerEvent,
    item: TileLayoutItem,
    mode: 'move' | 'resize'
  ) => {
    if (cols === 1 && mode === 'resize') return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    const startState: DragState = {
      id: item.id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origRect: { x: item.x, y: item.y, w: item.w, h: item.h },
      dx: 0,
      dy: 0,
      previewRect: { x: item.x, y: item.y, w: item.w, h: item.h },
    };
    setDrag(startState);

    const unitX = colWidth + GAP;
    const unitY = ROW_HEIGHT + GAP;

    const handleMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startState.startX;
      const dy = ev.clientY - startState.startY;
      let nextRect = { ...startState.origRect };

      if (mode === 'move') {
        const moveCols = Math.round(dx / unitX);
        const moveRows = Math.round(dy / unitY);
        const nx = Math.max(0, Math.min(cols - item.w, startState.origRect.x + moveCols));
        const ny = Math.max(0, startState.origRect.y + moveRows);
        nextRect = { ...startState.origRect, x: nx, y: ny };
      } else {
        const deltaW = Math.round(dx / unitX);
        const deltaH = Math.round(dy / unitY);
        const nw = Math.max(Math.min(item.minW, cols), Math.min(Math.min(item.maxW, cols - item.x), startState.origRect.w + deltaW));
        const nh = Math.max(item.minH, Math.min(item.maxH, startState.origRect.h + deltaH));
        nextRect = { ...startState.origRect, w: nw, h: nh };
      }

      setDrag((prev) => (prev ? { ...prev, dx, dy, previewRect: nextRect } : null));
    };

    const handleUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);

      const dx = ev.clientX - startState.startX;
      const dy = ev.clientY - startState.startY;
      let finalRect = { ...startState.origRect };
      if (mode === 'move') {
        const nx = Math.max(0, Math.min(cols - item.w, startState.origRect.x + Math.round(dx / unitX)));
        const ny = Math.max(0, startState.origRect.y + Math.round(dy / unitY));
        finalRect = { ...startState.origRect, x: nx, y: ny };
      } else {
        const nw = Math.max(Math.min(item.minW, cols), Math.min(Math.min(item.maxW, cols - item.x), startState.origRect.w + Math.round(dx / unitX)));
        const nh = Math.max(item.minH, Math.min(item.maxH, startState.origRect.h + Math.round(dy / unitY)));
        finalRect = { ...startState.origRect, w: nw, h: nh };
      }

      const updated = updateTileRect(tilesRef.current, item.id, finalRect, cols);
      const compacted = compactLayout(updated, cols);
      onChangeTiles(compacted);
      setDrag(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const handleHide = (id: TileType) => {
    const next = tiles.map((t) => (t.id === id ? { ...t, visible: false } : t));
    onChangeTiles(compactLayout(next, cols));
  };

  const handleQuickResize = (item: TileLayoutItem, dw: number, dh: number) => {
    const nextW = Math.max(Math.min(item.minW, cols), Math.min(Math.min(item.maxW, cols), item.w + dw));
    const nextH = Math.max(item.minH, Math.min(item.maxH, item.h + dh));
    const updated = updateTileRect(tiles, item.id, { x: item.x, y: item.y, w: nextW, h: nextH }, cols);
    onChangeTiles(compactLayout(updated, cols));
  };

  // Single-column mobile flow for silky touch scrolling
  if (cols === 1) {
    return (
      <div ref={containerRef} className="flex flex-col gap-3.5 pb-6">
        {displayTiles.map((item, idx) => (
          <div key={item.id} className="tile-card p-4 relative flex flex-col min-h-[210px]">
            {editMode && (
              <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-border">
                <span className="text-xs font-semibold text-muted flex items-center gap-1.5">
                  <span>{TILE_META[item.id].icon}</span> {TILE_META[item.id].title}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => {
                      const prev = displayTiles[idx - 1];
                      if (!prev) return;
                      onChangeTiles(
                        compactLayout(
                          tiles.map((t) =>
                            t.id === item.id
                              ? { ...t, y: prev.y - 1 }
                              : t
                          ),
                          DESKTOP_COLS
                        )
                      );
                    }}
                    className="px-2 py-0.5 text-[11px] rounded-lg bg-surface-2 hover:bg-accent-soft disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={idx === displayTiles.length - 1}
                    onClick={() => {
                      const nxt = displayTiles[idx + 1];
                      if (!nxt) return;
                      onChangeTiles(
                        compactLayout(
                          tiles.map((t) =>
                            t.id === item.id
                              ? { ...t, y: nxt.y + nxt.h + 1 }
                              : t
                          ),
                          DESKTOP_COLS
                        )
                      );
                    }}
                    className="px-2 py-0.5 text-[11px] rounded-lg bg-surface-2 hover:bg-accent-soft disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHide(item.id)}
                    className="p-1 rounded-lg text-muted hover:text-neg hover:bg-neg-soft"
                    title="Hide tile"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
            <div className="flex-1 min-h-0 flex flex-col">{renderTile(item.id, { w: 1, h: item.h })}</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        height: totalHeight,
        ['--grid-cell-w' as string]: `${colWidth + GAP}px`,
        ['--grid-cell-h' as string]: `${ROW_HEIGHT + GAP}px`,
      }}
      className={`relative w-full transition-[height] duration-200 ${
        editMode ? 'tile-grid-edit-bg p-0' : ''
      }`}
    >
      {/* Ghost drop placeholder during drag/resize */}
      {drag && (
        <div
          style={{
            left: drag.previewRect.x * (colWidth + GAP),
            top: drag.previewRect.y * (ROW_HEIGHT + GAP),
            width: drag.previewRect.w * colWidth + (drag.previewRect.w - 1) * GAP,
            height: drag.previewRect.h * ROW_HEIGHT + (drag.previewRect.h - 1) * GAP,
            borderRadius: 'var(--radius-tile)',
          }}
          className="absolute z-10 border-2 border-dashed border-accent bg-accent-soft transition-all duration-100 pointer-events-none"
        />
      )}

      {displayTiles.map((item) => {
        const isActive = drag?.id === item.id;
        const baseLeft = item.x * (colWidth + GAP);
        const baseTop = item.y * (ROW_HEIGHT + GAP);
        const baseWidth = item.w * colWidth + (item.w - 1) * GAP;
        const baseHeight = item.h * ROW_HEIGHT + (item.h - 1) * GAP;

        const style: React.CSSProperties =
          isActive && drag.mode === 'move'
            ? {
                left: baseLeft + drag.dx,
                top: baseTop + drag.dy,
                width: baseWidth,
                height: baseHeight,
              }
            : isActive && drag.mode === 'resize'
            ? {
                left: baseLeft,
                top: baseTop,
                width: Math.max(160, baseWidth + drag.dx),
                height: Math.max(160, baseHeight + drag.dy),
              }
            : {
                left: baseLeft,
                top: baseTop,
                width: baseWidth,
                height: baseHeight,
                transition: 'left 220ms cubic-bezier(.2,.8,.2,1), top 220ms cubic-bezier(.2,.8,.2,1), width 200ms ease, height 200ms ease',
              };

        return (
          <div
            key={item.id}
            style={style}
            className={`tile-card absolute flex flex-col overflow-hidden ${
              isActive && drag.mode === 'move' ? 'tile-dragging no-select' : ''
            } ${isActive && drag.mode === 'resize' ? 'tile-resizing no-select' : ''} ${
              editMode ? 'ring-1 ring-accent/30' : ''
            }`}
          >
            {/* Optional slim drag bar in edit mode OR subtle hover grip */}
            {editMode ? (
              <div
                onPointerDown={(e) => startInteraction(e, item, 'move')}
                className="flex items-center justify-between gap-2 px-3 py-1.5 bg-accent-soft border-b border-border cursor-grab active:cursor-grabbing no-select shrink-0"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-accent truncate">
                  <GripHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{TILE_META[item.id].title}</span>
                  <span className="opacity-70 font-normal">
                    ({item.w}×{item.h})
                  </span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0" onPointerDown={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => handleQuickResize(item, -1, 0)}
                    disabled={item.w <= item.minW}
                    className="p-1 rounded hover:bg-surface disabled:opacity-30 text-text"
                    title="Narrower"
                  >
                    <Minimize2 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickResize(item, 1, 0)}
                    disabled={item.w >= Math.min(item.maxW, cols)}
                    className="p-1 rounded hover:bg-surface disabled:opacity-30 text-text"
                    title="Wider"
                  >
                    <Maximize2 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHide(item.id)}
                    className="p-1 rounded hover:bg-neg-soft text-muted hover:text-neg"
                    title="Hide tile"
                  >
                    <EyeOff className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ) : (
              <div
                onPointerDown={(e) => startInteraction(e, item, 'move')}
                title="Drag to rearrange tile"
                className="absolute top-1.5 left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded-full bg-surface-2/80 border border-border/60 opacity-0 hover:opacity-100 focus-within:opacity-100 cursor-grab active:cursor-grabbing transition-opacity flex items-center gap-1"
              >
                <GripHorizontal className="w-3.5 h-3.5 text-muted" />
              </div>
            )}

            {/* Tile Body */}
            <div className="flex-1 min-h-0 p-4 flex flex-col overflow-y-auto custom-scroll">
              {renderTile(item.id, { w: item.w, h: item.h })}
            </div>

            {/* Corner Resize Handle */}
            <button
              type="button"
              onPointerDown={(e) => startInteraction(e, item, 'resize')}
              title="Drag to resize tile"
              aria-label={`Resize ${TILE_META[item.id].title}`}
              className={`absolute bottom-1 right-1 z-20 w-5 h-5 flex items-end justify-end p-1 rounded-br-xl cursor-nwse-resize no-select transition-opacity ${
                editMode ? 'opacity-90' : 'opacity-20 hover:opacity-90'
              }`}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" className="text-muted">
                <path
                  d="M9 1L1 9M9 5L5 9"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        );
      })}
    </div>
  );
};
