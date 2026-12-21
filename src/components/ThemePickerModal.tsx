import React from 'react';
import { Check, Palette } from 'lucide-react';
import type { ThemeId } from '../types';
import { THEMES } from '../themes/themes';

interface ThemePickerModalProps {
  open: boolean;
  theme: ThemeId;
  onSelect: (id: ThemeId) => void;
  onClose: () => void;
}

export const ThemePickerModal: React.FC<ThemePickerModalProps> = ({
  open,
  theme,
  onSelect,
  onClose,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in"
      onClick={onClose}
    >
      <div
        className="tile-card w-full max-w-2xl p-5 max-h-[85vh] overflow-y-auto custom-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-accent" />
            <div>
              <h2 className="text-lg font-bold">Choose Your Theme</h2>
              <p className="text-xs text-muted">Soft, Light, Dark, Aesthetic &amp; more — saved offline</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-surface-2 hover:bg-accent-soft text-text"
          >
            Close
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {THEMES.map((t) => {
            const active = t.id === theme;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelect(t.id)}
                className={`p-3.5 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 ${
                  active
                    ? 'border-accent bg-accent-soft ring-2 ring-accent/25'
                    : 'border-border bg-surface-2/40 hover:border-accent/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-text">{t.name}</span>
                    {active && <Check className="w-4 h-4 text-accent" />}
                  </div>
                  <div className="text-[11px] text-muted">{t.tagline}</div>
                </div>
                <div className="flex items-center -space-x-1.5 shrink-0">
                  {t.swatches.map((hex, i) => (
                    <span
                      key={i}
                      style={{ backgroundColor: hex }}
                      className="w-6 h-6 rounded-full border-2 border-white/80 shadow-sm"
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
