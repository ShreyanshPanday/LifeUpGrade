import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { BellOff, CalendarOff, Trash2, X } from 'lucide-react';
import type { OffDayEntry, OffDayReason } from '../types';
import { formatFriendlyDate, toDateKey } from '../utils/date';

export const OFF_DAY_REASONS: { id: OffDayReason; label: string; emoji: string }[] = [
  { id: 'rest', label: 'Rest / Recharge', emoji: '🌿' },
  { id: 'wedding', label: 'Wedding / Event', emoji: '💍' },
  { id: 'family', label: 'Family Time', emoji: '👨‍👩‍👧' },
  { id: 'sick', label: 'Sick / Recovery', emoji: '🛌' },
  { id: 'travel', label: 'Travel Day', emoji: '✈️' },
  { id: 'festival', label: 'Festival / Holiday', emoji: '🎉' },
  { id: 'emergency', label: 'Tough Day / Emergency', emoji: '🤍' },
  { id: 'other', label: 'Other', emoji: '📌' },
];

interface OffDayModalProps {
  open: boolean;
  offDays: Record<string, OffDayEntry>;
  onClose: () => void;
  onSaveOffDay: (entry: OffDayEntry) => void;
  onRemoveOffDay: (dateKey: string) => void;
}

export const OffDayModal: React.FC<OffDayModalProps> = ({
  open,
  offDays,
  onClose,
  onSaveOffDay,
  onRemoveOffDay,
}) => {
  const today = toDateKey();
  const [date, setDate] = useState(today);
  const existing = offDays[date];
  const [reason, setReason] = useState<OffDayReason>(existing?.reason ?? 'rest');
  const [note, setNote] = useState(existing?.note ?? '');
  const [muteNotifications, setMuteNotifications] = useState(existing?.muteNotifications ?? true);

  if (!open) return null;

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    const e = offDays[nextDate];
    setReason(e?.reason ?? 'rest');
    setNote(e?.note ?? '');
    setMuteNotifications(e?.muteNotifications ?? true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveOffDay({
      date,
      reason,
      note: note.trim() || undefined,
      muteNotifications,
      createdAt: new Date().toISOString(),
    });
    onClose();
  };

  const sortedOffDays = Object.values(offDays).sort((a, b) => b.date.localeCompare(a.date));

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-in"
      onClick={onClose}
    >
      <div
        className="tile-card w-full max-w-lg max-h-[90vh] overflow-y-auto custom-scroll p-5 space-y-4 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <CalendarOff className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-text">Take an Off / Rest Day</h2>
              <p className="text-xs text-muted">
                All streaks &amp; Habit Strength stay safely paused. Do only what feels right — zero guilt.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-muted hover:text-text hover:bg-surface-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-muted">Which day? (Today or upcoming)</span>
            <input
              type="date"
              value={date}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-muted">Reason</span>
            <div className="grid grid-cols-2 gap-2">
              {OFF_DAY_REASONS.map((r) => {
                const active = reason === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setReason(r.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-all ${
                      active
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-border bg-surface-2/50 text-text hover:border-accent/40'
                    }`}
                  >
                    <span className="text-base leading-none">{r.emoji}</span>
                    <span className="truncate">{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-muted">Optional note</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Sister's wedding, taking the full day off to celebrate!"
              className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-surface-2/70 border border-border cursor-pointer">
            <div className="flex items-center gap-2.5">
              <BellOff className="w-4 h-4 text-accent shrink-0" />
              <div>
                <div className="text-xs font-bold text-text">Mute reminder notifications for this day</div>
                <div className="text-[11px] text-muted">
                  Skips time &amp; location reminder popups so you can rest undisturbed.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={muteNotifications}
              onChange={(e) => setMuteNotifications(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)]"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-surface-2 text-xs font-semibold text-text"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold hover:opacity-90"
            >
              {offDays[date] ? 'Update Off Day' : `Set ${formatFriendlyDate(date)} as Rest Day`}
            </button>
          </div>
        </form>

        {sortedOffDays.length > 0 && (
          <div className="space-y-2 pt-3 border-t border-border">
            <div className="text-xs font-bold text-text">Saved Rest / Off Days</div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scroll pr-1">
              {sortedOffDays.map((entry) => {
                const meta = OFF_DAY_REASONS.find((r) => r.id === entry.reason);
                return (
                  <div
                    key={entry.date}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-2/60 border border-border/70 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-text truncate">
                        {meta?.emoji} {formatFriendlyDate(entry.date)} ({entry.date}) · {meta?.label}
                      </div>
                      <div className="text-[11px] text-muted truncate">
                        {entry.note ? `${entry.note} · ` : ''}
                        {entry.muteNotifications ? 'Notifications muted' : 'Notifications on'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveOffDay(entry.date)}
                      className="p-1.5 rounded-lg text-muted hover:text-neg hover:bg-neg-soft shrink-0"
                      title="Remove Off Day"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
