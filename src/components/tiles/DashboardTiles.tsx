import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Circle,
  Compass,
  Flame,
  MapPin,
  Moon,
  Navigation,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Square,
  TrendingUp,
} from 'lucide-react';
import type { AppState, ScorecardRating, TileType, ViewId } from '../../types';
import { aggregateByHorizon, computeDailyAtomicScore, computeStreakCompound } from '../../utils/analytics';
import { formatDuration, formatStopwatch, formatTime, toDateKey } from '../../utils/date';
import { ScorecardBadge } from '../ScorecardBadge';

export interface TileActions {
  toggleHabitToday: (habitId: string) => void;
  markBadHabitSlip: (habitId: string) => void;
  setHabitScorecard: (habitId: string, rating: ScorecardRating) => void;
  toggleTask: (taskId: string) => void;
  addTask: (title: string, scorecard?: ScorecardRating) => void;
  setTaskScorecard: (taskId: string, rating: ScorecardRating) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  stopAndLogTimer: () => void;
  updateTimerMeta: (patch: Partial<AppState['activeTimer']>) => void;
  manualCheckIn: (placeId: string | null, source?: 'manual' | 'simulated') => void;
  toggleReminder: (reminderId: string) => void;
  saveDailyNote: (dateKey: string, note: string) => void;
  navigate: (view: ViewId) => void;
}

interface RenderTileProps {
  id: TileType;
  state: AppState;
  actions: TileActions;
  timerElapsedMs: number;
  size: { w: number; h: number };
}

export const DashboardTileContent: React.FC<RenderTileProps> = ({
  id,
  state,
  actions,
  timerElapsedMs,
}) => {
  const today = toDateKey();
  const [quickTask, setQuickTask] = useState('');

  const dailyScore = useMemo(() => computeDailyAtomicScore(state, today), [state, today]);
  const compound = useMemo(() => computeStreakCompound(state), [state]);
  const weekly = useMemo(() => aggregateByHorizon(state, 'weekly'), [state]);

  if (id === 'compound') {
    const pctToday = dailyScore.effectiveDelta * 100;
    const width = 240;
    const height = 82;
    const ptsGood: string[] = [];
    const ptsBad: string[] = [];
    for (let i = 0; i <= 24; i++) {
      const day = (i / 24) * 365;
      const valGood = Math.pow(1.01, day); // 1 -> 37.78
      const valBad = Math.pow(0.99, day); // 1 -> 0.025
      const x = (i / 24) * width;
      const yGood = height - 8 - (valGood / 38) * (height - 16);
      const yBad = height - 8 - (valBad / 38) * (height - 16);
      ptsGood.push(`${x.toFixed(1)},${yGood.toFixed(1)}`);
      ptsBad.push(`${x.toFixed(1)},${yBad.toFixed(1)}`);
    }
    return (
      <div className="flex flex-col h-full justify-between gap-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-accent">
              <TrendingUp className="w-3.5 h-3.5" /> Atomic Compound
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tracking-tight text-text">
                {pctToday >= 0 ? `+${pctToday.toFixed(2)}%` : `${pctToday.toFixed(2)}%`}
              </span>
              <span className="text-xs text-muted">today’s shift</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => actions.navigate('analytics')}
            className="px-2.5 py-1 rounded-xl bg-accent-soft text-accent text-xs font-bold hover:opacity-85 shrink-0"
          >
            37.78× / yr
          </button>
        </div>

        <div className="flex-1 min-h-[60px] flex items-center">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full max-h-[96px] overflow-visible">
            <defs>
              <linearGradient id="compGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--pos)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--pos)" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <line x1="0" y1={height - 10} x2={width} y2={height - 10} stroke="var(--border)" strokeDasharray="3 3" />
            <polyline points={ptsBad.join(' ')} fill="none" stroke="var(--neg)" strokeWidth="1.8" opacity="0.65" />
            <polygon points={`0,${height - 8} ${ptsGood.join(' ')} ${width},${height - 8}`} fill="url(#compGrad)" />
            <polyline points={ptsGood.join(' ')} fill="none" stroke="var(--pos)" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx={width} cy={8} r="4" fill="var(--pos)" />
          </svg>
        </div>

        <div className="flex items-center justify-between text-[11px] text-muted pt-1 border-t border-border/70">
          <span>
            30-day momentum: <strong className="text-text">{compound.currentMultiplier.toFixed(2)}×</strong>
          </span>
          <span>
            1.01³⁶⁵ = <strong className="text-pos">37.78×</strong> · 0.99³⁶⁵ = <strong className="text-neg">0.03×</strong>
          </span>
        </div>
      </div>
    );
  }

  if (id === 'scorecard') {
    const total = Math.max(1, dailyScore.positive + dailyScore.neutral + dailyScore.negative);
    const posPct = Math.round((dailyScore.positive / total) * 100);
    return (
      <div className="flex flex-col h-full justify-between">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-text">Habit Scorecard</h3>
          <button
            type="button"
            onClick={() => actions.navigate('habits')}
            className="text-[11px] font-medium text-accent hover:underline"
          >
            All
          </button>
        </div>
        <div className="flex items-center gap-3 my-auto py-1">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center shrink-0 relative"
            style={{
              background: `conic-gradient(var(--pos) ${posPct}%, var(--surface-2) ${posPct}%)`,
            }}
          >
            <div className="w-12 h-12 rounded-full bg-surface flex flex-col items-center justify-center">
              <span className="text-sm font-extrabold text-text">{posPct}%</span>
            </div>
          </div>
          <div className="flex flex-col gap-1.5 flex-1 min-w-0">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-muted">
                <ScorecardBadge value="+" /> Effective
              </span>
              <strong className="text-pos">{dailyScore.positive}</strong>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-muted">
                <ScorecardBadge value="=" /> Neutral
              </span>
              <strong className="text-neu">{dailyScore.neutral}</strong>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-muted">
                <ScorecardBadge value="-" /> Negative
              </span>
              <strong className="text-neg">{dailyScore.negative}</strong>
            </div>
          </div>
        </div>
        <p className="text-[11px] text-muted truncate">
          {dailyScore.completedHabits}/{dailyScore.totalBuildHabits} build habits logged today
        </p>
      </div>
    );
  }

  if (id === 'location') {
    const currentPlace = state.places.find((p) => p.id === state.currentPlaceId);
    const unconfirmed = state.trips.filter((t) => !t.confirmed).length;
    return (
      <div className="flex flex-col h-full justify-between gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-text">
            <MapPin className="w-3.5 h-3.5 text-accent" /> Location
          </div>
          <button
            type="button"
            onClick={() => actions.navigate('locations')}
            className="text-[11px] font-medium text-accent hover:underline"
          >
            Manage
          </button>
        </div>

        <div className="p-2.5 rounded-2xl bg-surface-2/80 border border-border/70">
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: state.isOutOfHouse ? 'var(--accent-2)' : currentPlace?.color ?? 'var(--pos)',
              }}
            />
            <span className="text-sm font-bold text-text truncate">
              {state.isOutOfHouse ? 'Out of House' : currentPlace?.name ?? 'Unknown'}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px] text-muted">
            <span>
              {state.profile.locationAutoEnabled
                ? `Auto GPS · ${state.profile.defaultGeofenceRadius}m`
                : 'Manual / Offline ready'}
            </span>
            {unconfirmed > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-accent-soft text-accent font-semibold">
                {unconfirmed} to confirm
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {state.places.slice(0, 3).map((p) => {
            const here = !state.isOutOfHouse && state.currentPlaceId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => actions.manualCheckIn(p.id, 'manual')}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-all ${
                  here
                    ? 'bg-accent text-[var(--accent-text)]'
                    : 'bg-surface-2 hover:bg-accent-soft text-text'
                }`}
              >
                {p.name.split(' ')[0]}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => actions.manualCheckIn(null, 'manual')}
            className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-all ${
              state.isOutOfHouse
                ? 'bg-accent-2 text-white'
                : 'bg-surface-2 hover:bg-accent-soft text-muted'
            }`}
          >
            Out
          </button>
        </div>
      </div>
    );
  }

  if (id === 'habits') {
    const buildHabits = state.habits.filter((h) => h.active && h.kind === 'build');
    return (
      <div className="flex flex-col h-full min-h-0">
        <div className="flex items-center justify-between mb-2 shrink-0">
          <h3 className="text-sm font-bold text-text">Daily Habits to Build</h3>
          <button
            type="button"
            onClick={() => actions.navigate('habits')}
            className="text-[11px] font-medium text-accent hover:underline"
          >
            + Edit / 4 Laws
          </button>
        </div>
        <div className="flex-1 overflow-y-auto custom-scroll space-y-1.5 pr-1">
          {buildHabits.map((h) => {
            const done = !!h.history[today];
            return (
              <div
                key={h.id}
                onClick={() => actions.toggleHabitToday(h.id)}
                className={`flex items-center gap-2.5 p-2.5 rounded-2xl border cursor-pointer transition-all ${
                  done
                    ? 'bg-pos-soft/50 border-pos/30'
                    : 'bg-surface-2/40 border-border/70 hover:border-accent/40'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="w-5 h-5 text-pos shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-muted shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className={`text-xs font-semibold truncate ${done ? 'line-through text-muted' : 'text-text'}`}>
                    {h.title}
                  </div>
                  <div className="text-[10px] text-muted truncate">2-min: {h.twoMinRule}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-accent-2">
                    <Flame className="w-3 h-3" /> {h.streak}
                  </span>
                  <ScorecardBadge
                    value={h.scorecard}
                    onChange={(next) => actions.setHabitScorecard(h.id, next)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (id === 'tasks') {
    const todayTasks = state.tasks.filter((t) => t.date === today);
    const submit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!quickTask.trim()) return;
      actions.addTask(quickTask.trim(), '+');
      setQuickTask('');
    };
    return (
      <div className="flex flex-col h-full min-h-0">
        <div className="flex items-center justify-between mb-2 shrink-0">
          <h3 className="text-sm font-bold text-text">Today’s Tasks</h3>
          <button
            type="button"
            onClick={() => actions.navigate('tasks')}
            className="text-[11px] font-medium text-accent hover:underline"
          >
            Full List
          </button>
        </div>

        <form onSubmit={submit} className="flex gap-1.5 mb-2 shrink-0">
          <input
            value={quickTask}
            onChange={(e) => setQuickTask(e.target.value)}
            placeholder="Quick add task..."
            className="flex-1 min-w-0 text-xs px-3 py-1.5 rounded-xl bg-surface-2 border border-border focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            className="px-2.5 py-1.5 rounded-xl bg-accent text-[var(--accent-text)] hover:opacity-90"
            title="Add task"
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>

        <div className="flex-1 overflow-y-auto custom-scroll space-y-1.5 pr-1">
          {todayTasks.map((t) => (
            <div
              key={t.id}
              onClick={() => actions.toggleTask(t.id)}
              className={`flex items-center gap-2.5 p-2 rounded-xl border cursor-pointer transition-all ${
                t.done
                  ? 'bg-surface-2/30 border-border/50 opacity-70'
                  : 'bg-surface-2/50 border-border/70 hover:border-accent/40'
              }`}
            >
              <button
                type="button"
                className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                  t.done ? 'bg-pos border-pos text-white' : 'border-muted'
                }`}
              >
                {t.done && <Check className="w-3 h-3" />}
              </button>
              <span className={`text-xs flex-1 truncate ${t.done ? 'line-through text-muted' : 'text-text font-medium'}`}>
                {t.title}
              </span>
              <span className="text-[10px] text-muted shrink-0">{t.estimatedMinutes}m</span>
              <ScorecardBadge
                value={t.scorecard}
                onChange={(next) => actions.setTaskScorecard(t.id, next)}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (id === 'timer') {
    const active = state.activeTimer;
    return (
      <div className="flex flex-col h-full justify-between gap-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-text">Focus Timer</h3>
          <ScorecardBadge
            value={active.scorecard}
            onChange={(next) => actions.updateTimerMeta({ scorecard: next })}
          />
        </div>

        <input
          value={active.label}
          onChange={(e) => actions.updateTimerMeta({ label: e.target.value })}
          className="text-xs px-2.5 py-1.5 rounded-xl bg-surface-2 border border-border focus:outline-none focus:border-accent"
          placeholder="What are you working on?"
        />

        <div className="text-center py-1">
          <div className="text-3xl font-extrabold font-mono tracking-tight text-text">
            {formatStopwatch(timerElapsedMs)}
          </div>
          <select
            value={active.categoryId}
            onChange={(e) => actions.updateTimerMeta({ categoryId: e.target.value })}
            className="mt-1 text-[11px] bg-transparent text-muted focus:outline-none cursor-pointer"
          >
            {state.categories.map((c) => (
              <option key={c.id} value={c.id} className="bg-surface text-text">
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          {!active.running ? (
            <button
              type="button"
              onClick={actions.startTimer}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold hover:opacity-90"
            >
              <Play className="w-3.5 h-3.5" /> Start
            </button>
          ) : (
            <button
              type="button"
              onClick={actions.pauseTimer}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-accent-2 text-white text-xs font-bold hover:opacity-90"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
          )}
          <button
            type="button"
            disabled={timerElapsedMs < 1000}
            onClick={actions.stopAndLogTimer}
            className="px-3 py-2 rounded-xl bg-surface-2 border border-border text-text text-xs font-semibold hover:bg-pos-soft hover:text-pos disabled:opacity-40"
            title="Stop & log time"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (id === 'timeChart') {
    const maxMin = Math.max(60, ...weekly.buckets.map((b) => b.minutes));
    return (
      <div className="flex flex-col h-full justify-between gap-2">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-text">7-Day Time Pulse</h3>
            <p className="text-[11px] text-muted">
              {formatDuration(weekly.totalMinutes)} total · avg {formatDuration(weekly.dailyAvgMinutes)}/day
            </p>
          </div>
          <button
            type="button"
            onClick={() => actions.navigate('analytics')}
            className="text-[11px] font-semibold text-accent hover:underline"
          >
            D / W / M / Y / 5Y / 10Y →
          </button>
        </div>
        <div className="flex items-end justify-between gap-2 flex-1 min-h-[76px] pt-2">
          {weekly.buckets.map((b, i) => {
            const pct = Math.max(6, Math.round((b.minutes / maxMin) * 100));
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <span className="text-[9px] text-muted">{Math.round(b.minutes / 60)}h</span>
                <div className="w-full max-w-[34px] flex-1 flex items-end">
                  <div
                    style={{ height: `${pct}%`, background: i === weekly.buckets.length - 1 ? 'var(--accent)' : 'var(--accent-soft)' }}
                    className={`w-full rounded-t-lg transition-all ${
                      i === weekly.buckets.length - 1 ? '' : 'border border-accent/25'
                    }`}
                  />
                </div>
                <span className="text-[10px] font-medium text-muted">{b.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (id === 'wrapup') {
    const todayWrap = state.wrapUps[today];
    const unconfirmed = state.trips.filter((t) => !t.confirmed).length;
    return (
      <div className="flex flex-col h-full justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-text">
          <Moon className="w-4 h-4 text-accent" /> Day Wrap-Up AI
        </div>
        <p className="text-xs text-muted leading-relaxed">
          {todayWrap
            ? `Saved for today. Mood ${todayWrap.mood}/5 · "${todayWrap.onePercentWin || todayWrap.rawNote.slice(0, 48)}"`
            : 'Write your day in plain words. AI extracts missed habits, time logs & trips for you to Confirm or Deny.'}
        </p>
        {unconfirmed > 0 && (
          <div className="text-[11px] font-medium px-2.5 py-1.5 rounded-xl bg-accent-soft text-accent">
            <Navigation className="w-3 h-3 inline mr-1" />
            {unconfirmed} trip{unconfirmed > 1 ? 's' : ''} awaiting nightly confirmation
          </div>
        )}
        <button
          type="button"
          onClick={() => actions.navigate('wrapup')}
          className="w-full py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold hover:opacity-90"
        >
          {todayWrap ? 'View / Update Wrap-Up' : 'Start Wrap-Up'}
        </button>
      </div>
    );
  }

  if (id === 'reminders') {
    return (
      <div className="flex flex-col h-full min-h-0">
        <div className="flex items-center justify-between mb-2 shrink-0">
          <div className="flex items-center gap-1.5 text-sm font-bold text-text">
            <Bell className="w-4 h-4 text-accent" /> Smart Reminders
          </div>
          <button
            type="button"
            onClick={() => actions.navigate('reminders')}
            className="text-[11px] font-medium text-accent hover:underline"
          >
            + Add
          </button>
        </div>
        <div className="flex-1 overflow-y-auto custom-scroll space-y-1.5 pr-1">
          {state.reminders.map((r) => {
            const place = state.places.find((p) => p.id === r.placeId);
            return (
              <div
                key={r.id}
                className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-opacity ${
                  r.enabled ? 'bg-surface-2/50 border-border/70' : 'bg-surface-2/20 border-border/40 opacity-55'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-text truncate">{r.title}</div>
                  <div className="text-[10px] text-muted truncate">
                    {r.mode === 'time' && `Time: ${r.time} (${r.repeat})`}
                    {r.mode === 'location' && `${r.placeTrigger === 'exit' ? 'Leaving' : 'Within ' + r.radiusMeters + 'm of'} ${place?.name ?? 'Place'}`}
                    {r.mode === 'both' && `${r.time} + ${r.placeTrigger === 'exit' ? 'Leave' : 'Arrive'} ${place?.name ?? 'Place'} (${r.radiusMeters}m)`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => actions.toggleReminder(r.id)}
                  className={`w-9 h-5 rounded-full transition-colors p-0.5 shrink-0 ${
                    r.enabled ? 'bg-accent' : 'bg-border'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                      r.enabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (id === 'badHabits') {
    const breaks = state.habits.filter((h) => h.active && h.kind === 'break');
    return (
      <div className="flex flex-col h-full min-h-0">
        <div className="flex items-center justify-between mb-2 shrink-0">
          <div className="flex items-center gap-1.5 text-sm font-bold text-text">
            <ShieldCheck className="w-4 h-4 text-neg" /> Break Habits
          </div>
          <button
            type="button"
            onClick={() => actions.navigate('habits')}
            className="text-[11px] font-medium text-accent hover:underline"
          >
            Edit
          </button>
        </div>
        <div className="flex-1 overflow-y-auto custom-scroll space-y-2 pr-1">
          {breaks.map((h) => (
            <div key={h.id} className="p-2.5 rounded-xl bg-neg-soft/45 border border-neg/20">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-text truncate">{h.title}</span>
                <span className="text-[10px] font-bold text-pos shrink-0">{h.streak}d clean</span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-1">
                <span className="text-[10px] text-muted truncate">Swap: {h.replacementHabit || 'Pause & breathe'}</span>
                <button
                  type="button"
                  onClick={() => actions.markBadHabitSlip(h.id)}
                  className="text-[10px] font-semibold text-neg hover:underline shrink-0"
                >
                  Slip
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (id === 'identity') {
    return (
      <div className="flex flex-col h-full min-h-0">
        <div className="flex items-center justify-between mb-2 shrink-0">
          <div className="flex items-center gap-1.5 text-sm font-bold text-text">
            <Compass className="w-4 h-4 text-accent" /> Identity Votes
          </div>
        </div>
        <div className="flex-1 overflow-y-auto custom-scroll space-y-2 pr-1">
          {state.identities.map((idGoal) => {
            const pct = Math.min(100, Math.round((idGoal.votes / Math.max(1, idGoal.targetVotes)) * 100));
            return (
              <div key={idGoal.id} className="space-y-1">
                <div className="flex items-center justify-between text-[11px] gap-2">
                  <span className="font-medium text-text truncate">{idGoal.statement}</span>
                  <span className="text-muted shrink-0">{idGoal.votes}</span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden">
                  <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // notes
  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-text">Quick Scratchpad</h3>
        <span className="text-[10px] text-muted">Auto-saved offline</span>
      </div>
      <textarea
        value={state.dailyNotes[today] ?? ''}
        onChange={(e) => actions.saveDailyNote(today, e.target.value)}
        placeholder="Jot thoughts, cues, ideas, or wins..."
        className="flex-1 w-full resize-none rounded-xl bg-surface-2/60 border border-border p-3 text-xs text-text focus:outline-none focus:border-accent"
      />
    </div>
  );
};
