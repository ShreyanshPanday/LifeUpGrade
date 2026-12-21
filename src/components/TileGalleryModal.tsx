import React from 'react';
import { X, RotateCcw, Eye, EyeOff } from 'lucide-react';
import type { TileLayoutItem } from '../types';
import { TILE_META } from './TileGrid';
import { DEFAULT_TILES } from '../data/seed';
import { compactLayout, DESKTOP_COLS } from '../utils/gridLayout';

interface TileGalleryModalProps {
  open: boolean;
  tiles: TileLayoutItem[];
  onClose: () => void;
  onChangeTiles: (next: TileLayoutItem[]) => void;
}

export const TileGalleryModal: React.FC<TileGalleryModalProps> = ({
  open,
  tiles,
  onClose,
  onChangeTiles,
}) => {
  if (!open) return null;

  const toggle = (id: TileLayoutItem['id']) => {
    const next = tiles.map((t) => (t.id === id ? { ...t, visible: !t.visible } : t));
    onChangeTiles(compactLayout(next, DESKTOP_COLS));
  };

  const resetLayout = () => {
    onChangeTiles(compactLayout(DEFAULT_TILES, DESKTOP_COLS));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-in">
      <div className="tile-card w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h2 className="text-lg font-bold text-text">Personalize Your Tiles</h2>
            <p className="text-xs text-muted">
              Show only what fits your lifestyle. Drag headers to rearrange &amp; corner handles to resize.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-surface-2 text-muted hover:text-text"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto custom-scroll grid grid-cols-1 sm:grid-cols-2 gap-3">
          {tiles.map((t) => {
            const meta = TILE_META[t.id];
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => toggle(t.id)}
                className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                  t.visible
                    ? 'border-accent bg-accent-soft/70'
                    : 'border-border bg-surface-2/40 opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xl shrink-0">{meta.icon}</span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-text truncate">{meta.title}</div>
                    <div className="text-[11px] text-muted truncate">{meta.subtitle}</div>
                  </div>
                </div>
                {t.visible ? (
                  <Eye className="w-4 h-4 text-accent shrink-0" />
                ) : (
                  <EyeOff className="w-4 h-4 text-muted shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-border bg-surface-2/40">
          <button
            type="button"
            onClick={resetLayout}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-text px-3 py-2 rounded-xl hover:bg-surface-2"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Default Layout
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-accent text-[var(--accent-text)] hover:opacity-90"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
