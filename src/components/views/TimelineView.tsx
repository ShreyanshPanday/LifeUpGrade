import React, { useMemo, useState } from 'react';
import { CalendarClock, Check, Play, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { AppState, ScorecardRating, TimelineBlock } from '../../types';
import { addDays, formatDuration, formatFriendlyDate, timeStringToMinutes, toDateKey, uid } from '../../utils/date';
import { ScorecardBadge, ScorecardSelector } from '../ScorecardBadge';

interface TimelineViewProps {
  state: AppState;
  onAddBlock: (block: TimelineBlock) => void;
  onToggleBlock: (id: string) => void;
  onDeleteBlock: (id: string) => void;
  onAutoPlan: (dateKey: string) => void;
  onStartFocusFromBlock: (block: TimelineBlock) => void;
}

function fmtMins(mins: number): string {
  const clamped = Math.max(0, Math.min(1439, mins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  const dt = new Date();
  dt.setHours(h, m, 0, 0);
  return dt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export const TimelineView: React.FC<TimelineViewProps> = ({
  state,
  onAddBlock,
  onToggleBlock,
  onDeleteBlock,
  onAutoPlan,
  onStartFocusFromBlock,
}) => {
  const today = toDateKey();
  const [selectedDate, setSelectedDate] = useState(today);
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [categoryId, setCategoryId] = useState(state.categories[0]?.id ?? 'career');
  const [scorecard, setScorecard] = useState<ScorecardRating>('+');

  const wakeHour = Math.max(4, Math.min(10, Math.floor(timeStringToMinutes(state.profile.wakeTime || '06:30') / 60)));
  const sleepHour = Math.min(24, Math.max(20, Math.ceil(timeStringToMinutes(state.profile.sleepTime || '23:00') / 60)));
  const hours = Array.from({ length: sleepHour - wakeHour + 1 }, (_, i) => wakeHour + i);

  const dayBlocks = useMemo(
    () =>
      (state.timelineBlocks ?? [])
        .filter((b) => b.date === selectedDate)
        .sort((a, b) => a.startMinutes - b.startMinutes),
    [state.timelineBlocks, selectedDate]
  );

  const totalPlanned = dayBlocks.reduce((acc, b) => acc + b.durationMinutes, 0);
  const totalDone = dayBlocks.filter((b) => b.done).reduce((acc, b) => acc + b.durationMinutes, 0);
  const now = new Date();
  const nowHour = now.getHours();
  const nowMins = nowHour * 60 + now.getMinutes();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddBlock({
      id: uid('tb'),
      date: selectedDate,
      startMinutes: timeStringToMinutes(startTime),
      durationMinutes,
      title: title.trim(),
      categoryId,
      scorecard,
      done: false,
    });
    setTitle('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-5 animate-in pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text flex items-center gap-2">
            <CalendarClock className="w-6 h-6 text-accent" /> Visual Daily Timeline
          </h1>
          <p className="text-xs text-muted">
            Fight time-blindness by seeing {formatFriendlyDate(selectedDate)} as clear chronological blocks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onAutoPlan(selectedDate)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-accent-soft text-accent text-xs font-bold hover:opacity-85"
          >
            <Sparkles className="w-3.5 h-3.5" /> Auto-Plan Day
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
          >
            <Plus className="w-4 h-4" /> Add Block
          </button>
        </div>
      </div>

      {/* Date switcher + KPIs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, -1))}
            className="px-3 py-1.5 rounded-xl bg-surface border border-border text-xs font-semibold"
          >
            ← Prev
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-surface border border-border text-xs font-semibold"
          />
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            className="px-3 py-1.5 rounded-xl bg-surface border border-border text-xs font-semibold"
          >
            Next →
          </button>
        </div>
        <div className="text-xs text-muted">
          Planned: <strong className="text-text">{formatDuration(totalPlanned)}</strong> · Completed:{' '}
          <strong className="text-pos">{formatDuration(totalDone)}</strong>
        </div>
      </div>

      {showAdd && (
        <form onSubmit={submit} className="tile-card p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Block title (e.g., Deep study, Gym)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm"
            />
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
            />
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs">
              <span className="text-muted">Min:</span>
              <input
                type="number"
                min={5}
                max={360}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full bg-transparent focus:outline-none"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-surface-2 border border-border text-xs"
              >
                {state.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ScorecardSelector value={scorecard} onChange={setScorecard} />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
            >
              Save Time Block
            </button>
          </div>
        </form>
      )}

      {/* Chronological Hour Timeline */}
      <div className="tile-card p-4 sm:p-5 space-y-2">
        {hours.map((hr) => {
          const blocksInHour = dayBlocks.filter((b) => Math.floor(b.startMinutes / 60) === hr);
          const isCurrentHour = selectedDate === today && nowHour === hr;
          const label = fmtMins(hr * 60);

          return (
            <div key={hr} className="flex gap-3 sm:gap-4 group relative">
              <div className="w-16 shrink-0 pt-1 text-right">
                <span
                  className={`text-[11px] font-semibold ${
                    isCurrentHour ? 'text-accent font-extrabold' : 'text-muted'
                  }`}
                >
                  {label}
                </span>
              </div>

              <div
                className={`flex-1 min-h-[46px] border-t pb-2 pt-1.5 space-y-2 ${
                  isCurrentHour ? 'border-accent border-t-2' : 'border-border/70'
                }`}
              >
                {isCurrentHour && (
                  <div className="text-[10px] font-bold text-accent flex items-center gap-1 -mt-0.5">
                    <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                    Now · {fmtMins(nowMins)}
                  </div>
                )}

                {blocksInHour.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setStartTime(`${String(hr).padStart(2, '0')}:00`);
                      setShowAdd(true);
                    }}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity text-[11px] text-muted hover:text-accent inline-flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-accent-soft"
                  >
                    <Plus className="w-3 h-3" /> Add at {label}
                  </button>
                ) : (
                  blocksInHour.map((b) => {
                    const cat = state.categories.find((c) => c.id === b.categoryId);
                    return (
                      <div
                        key={b.id}
                        className={`flex items-center gap-3 p-3 rounded-2xl border transition-all ${
                          b.done ? 'opacity-65 bg-surface-2/40 border-border' : 'bg-surface-2/75 border-border/80'
                        }`}
                        style={{ borderLeftWidth: 4, borderLeftColor: cat?.color ?? 'var(--accent)' }}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleBlock(b.id)}
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                            b.done ? 'bg-pos border-pos text-white' : 'border-muted hover:border-accent'
                          }`}
                        >
                          {b.done && <Check className="w-3.5 h-3.5" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className={`text-sm font-bold truncate ${b.done ? 'line-through text-muted' : 'text-text'}`}>
                            {b.title}
                          </div>
                          <div className="text-[11px] text-muted">
                            {fmtMins(b.startMinutes)} – {fmtMins(b.startMinutes + b.durationMinutes)} ·{' '}
                            {formatDuration(b.durationMinutes)} · {cat?.name}
                          </div>
                        </div>
                        <ScorecardBadge value={b.scorecard} />
                        <button
                          type="button"
                          onClick={() => onStartFocusFromBlock(b)}
                          className="p-1.5 rounded-lg bg-accent-soft text-accent hover:opacity-85"
                          title="Start Focus Timer"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBlock(b.id)}
                          className="p-1.5 rounded-lg text-muted hover:text-neg hover:bg-neg-soft"
                          title="Delete block"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
