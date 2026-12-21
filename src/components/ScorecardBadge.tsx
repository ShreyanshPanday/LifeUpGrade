import React from 'react';
import type { ScorecardRating } from '../types';

interface ScorecardBadgeProps {
  value: ScorecardRating;
  onChange?: (next: ScorecardRating) => void;
  size?: 'sm' | 'md';
  showLabel?: boolean;
}

const META: Record<ScorecardRating, { label: string; desc: string; bg: string; fg: string }> = {
  '+': { label: 'Effective', desc: 'Positive habit (+)', bg: 'var(--pos-soft)', fg: 'var(--pos)' },
  '=': { label: 'Neutral', desc: 'Neutral habit (=)', bg: 'var(--neu-soft)', fg: 'var(--neu)' },
  '-': { label: 'Ineffective', desc: 'Bad habit (−)', bg: 'var(--neg-soft)', fg: 'var(--neg)' },
};

const ORDER: ScorecardRating[] = ['+', '=', '-'];

export const ScorecardBadge: React.FC<ScorecardBadgeProps> = ({
  value,
  onChange,
  size = 'sm',
  showLabel = false,
}) => {
  const m = META[value];
  const displayChar = value === '-' ? '−' : value;

  const handleClick = (e: React.MouseEvent) => {
    if (!onChange) return;
    e.stopPropagation();
    const next = ORDER[(ORDER.indexOf(value) + 1) % ORDER.length];
    onChange(next);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title={`${m.desc}${onChange ? ' · Click to cycle' : ''}`}
      style={{ background: m.bg, color: m.fg }}
      className={`inline-flex items-center justify-center gap-1 rounded-full font-bold transition-transform ${
        onChange ? 'cursor-pointer hover:scale-105 active:scale-95' : 'cursor-default'
      } ${size === 'sm' ? 'h-5 min-w-[20px] px-1.5 text-[11px]' : 'h-6 min-w-[26px] px-2 text-xs'}`}
    >
      <span className="leading-none">{displayChar}</span>
      {showLabel && <span className="font-medium text-[11px]">{m.label}</span>}
    </button>
  );
};

export const ScorecardSelector: React.FC<{
  value: ScorecardRating;
  onChange: (next: ScorecardRating) => void;
}> = ({ value, onChange }) => {
  return (
    <div className="inline-flex rounded-xl p-0.5 border border-border bg-surface-2">
      {ORDER.map((r) => {
        const active = value === r;
        const m = META[r];
        return (
          <button
            key={r}
            type="button"
            onClick={() => onChange(r)}
            style={active ? { background: m.bg, color: m.fg } : undefined}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
              active ? 'shadow-sm' : 'text-muted hover:text-text'
            }`}
            title={m.desc}
          >
            {r === '-' ? '−' : r} {m.label}
          </button>
        );
      })}
    </div>
  );
};
