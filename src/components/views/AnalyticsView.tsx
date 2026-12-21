import React, { useMemo, useState } from 'react';
import { Activity, BarChart3, Calendar, Plus, Trash2, TrendingUp } from 'lucide-react';
import type { AppState, ScorecardRating, TimeHorizon, TimeLog } from '../../types';
import { aggregateByHorizon, computeActivityHeatmap, computeMoodCorrelations } from '../../utils/analytics';
import { formatDuration, toDateKey, uid } from '../../utils/date';
import { ScorecardBadge, ScorecardSelector } from '../ScorecardBadge';

interface AnalyticsViewProps {
  state: AppState;
  onAddTimeLog: (log: TimeLog) => void;
  onDeleteTimeLog: (id: string) => void;
}

const HORIZONS: { id: TimeHorizon; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
  { id: '5year', label: '5-Year' },
  { id: 'decade', label: 'Decade' },
];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ state, onAddTimeLog, onDeleteTimeLog }) => {
  const [horizon, setHorizon] = useState<TimeHorizon>('weekly');
  const [label, setLabel] = useState('');
  const [minutes, setMinutes] = useState(45);
  const [categoryId, setCategoryId] = useState(state.categories[0]?.id ?? 'career');
  const [scorecard, setScorecard] = useState<ScorecardRating>('+');

  const summary = useMemo(() => aggregateByHorizon(state, horizon), [state, horizon]);
  const heatmap = useMemo(() => computeActivityHeatmap(state, 112), [state]);
  const moodData = useMemo(() => computeMoodCorrelations(state), [state]);
  const maxBucket = Math.max(30, ...summary.buckets.map((b) => b.minutes));

  const submitLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || minutes <= 0) return;
    onAddTimeLog({
      id: uid('tl'),
      date: toDateKey(),
      categoryId,
      label: label.trim(),
      minutes,
      scorecard,
      source: 'manual',
      createdAt: new Date().toISOString(),
    });
    setLabel('');
  };

  return (
    <div className="space-y-6 animate-in pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-accent" /> Time Horizons &amp; 1% Growth
          </h1>
          <p className="text-xs text-muted">
            See where every hour goes across Daily, Weekly, Monthly, Yearly, 5-Year &amp; Decade horizons.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-surface p-1 rounded-2xl border border-border">
          {HORIZONS.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setHorizon(h.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                horizon === h.id
                  ? 'bg-accent text-[var(--accent-text)] shadow-sm'
                  : 'text-muted hover:text-text'
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="tile-card p-4">
          <div className="text-[11px] font-semibold text-muted uppercase">Total Time</div>
          <div className="text-2xl font-extrabold text-text mt-1">
            {formatDuration(summary.totalMinutes)}
          </div>
          <div className="text-[11px] text-muted mt-0.5">{summary.subtitle}</div>
        </div>
        <div className="tile-card p-4">
          <div className="text-[11px] font-semibold text-muted uppercase">Daily Average</div>
          <div className="text-2xl font-extrabold text-text mt-1">
            {formatDuration(summary.dailyAvgMinutes)}
          </div>
          <div className="text-[11px] text-muted mt-0.5">Goal: {formatDuration(state.profile.dailyGoalMinutes)}</div>
        </div>
        <div className="tile-card p-4">
          <div className="text-[11px] font-semibold text-pos uppercase">Positive (+) vs Negative (−)</div>
          <div className="text-2xl font-extrabold text-pos mt-1">
            {formatDuration(summary.posMinutes)}
          </div>
          <div className="text-[11px] text-neg mt-0.5">Drift: {formatDuration(summary.negMinutes)}</div>
        </div>
        <div className="tile-card p-4">
          <div className="text-[11px] font-semibold text-accent uppercase flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" /> 1% Compound Rule
          </div>
          <div className="text-2xl font-extrabold text-accent mt-1">
            {summary.compoundMultiplier.toFixed(horizon === 'daily' ? 2 : 1)}×
          </div>
          <div className="text-[11px] text-muted mt-0.5">
            {horizon === '5year' || horizon === 'decade' ? 'Capped 1-yr ref: 37.78×/yr' : 'at +1% every day'}
          </div>
        </div>
      </div>

      {/* Main Stacked Bar Chart */}
      <div className="tile-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-text">{summary.title}</h2>
            <p className="text-xs text-muted">{summary.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {state.categories.map((c) => (
              <span key={c.id} className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                {c.name.split(' ')[0]}
              </span>
            ))}
          </div>
        </div>

        <div className="h-64 flex items-end gap-2 sm:gap-3 pt-6 pb-1 px-1 border-b border-border overflow-x-auto">
          {summary.buckets.map((bucket, idx) => {
            const totalPct = Math.max(4, Math.round((bucket.minutes / maxBucket) * 100));
            return (
              <div key={idx} className="flex-1 min-w-[34px] h-full flex flex-col items-center justify-end gap-1.5">
                <span className="text-[10px] font-semibold text-muted whitespace-nowrap">
                  {bucket.minutes >= 6000
                    ? `${(bucket.minutes / 60).toFixed(0)}h`
                    : formatDuration(bucket.minutes)}
                </span>
                <div
                  style={{ height: `${totalPct}%` }}
                  className="w-full max-w-[46px] rounded-t-xl overflow-hidden flex flex-col-reverse bg-surface-2 transition-all"
                  title={`${bucket.label}: ${formatDuration(bucket.minutes)}`}
                >
                  {state.categories.map((cat) => {
                    const m = bucket.byCategory[cat.id] || 0;
                    if (!m) return null;
                    const segPct = (m / Math.max(1, bucket.minutes)) * 100;
                    return (
                      <div
                        key={cat.id}
                        style={{ height: `${segPct}%`, backgroundColor: cat.color }}
                        title={`${cat.name}: ${formatDuration(m)}`}
                      />
                    );
                  })}
                </div>
                <span className="text-[11px] font-medium text-muted">{bucket.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Totals + Quick Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="tile-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-text">Time Distribution by Life Area</h2>
          <div className="space-y-3">
            {summary.categoryTotals.length === 0 ? (
              <p className="text-xs text-muted">No time logged yet for this horizon.</p>
            ) : (
              summary.categoryTotals.map(({ category, minutes: m, pct }) => (
                <div key={category.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-text flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: category.color }} />
                      {category.name}
                    </span>
                    <span className="text-muted">
                      <strong className="text-text">{formatDuration(m)}</strong> ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: category.color }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <form onSubmit={submitLog} className="tile-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-text flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-accent" /> Log Time Manually
          </h2>
          <input
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Activity (e.g., Studied system design, Evening walk)"
            className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
            >
              {state.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs">
              <span className="text-muted">Min:</span>
              <input
                type="number"
                min={1}
                max={720}
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="w-full bg-transparent text-text focus:outline-none"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <ScorecardSelector value={scorecard} onChange={setScorecard} />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
            >
              Log Activity
            </button>
          </div>
        </form>
      </div>

      {/* 16-Week Activity Heatmap */}
      <div className="tile-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-text flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-accent" /> Consistency Heatmap (Last 16 Weeks)
            </h2>
            <p className="text-[11px] text-muted">
              Combines completed habits, Scorecard ratio &amp; logged focus minutes. Hover any square for details.
            </p>
          </div>
          <div className="flex items-center gap-1 text-[10px] text-muted">
            <span>Less</span>
            {[0.12, 0.3, 0.55, 0.8, 1].map((op, i) => (
              <span
                key={i}
                className="w-3 h-3 rounded-sm"
                style={{
                  backgroundColor: i === 0 ? 'var(--surface-2)' : 'var(--pos)',
                  opacity: i === 0 ? 1 : op,
                }}
              />
            ))}
            <span>More</span>
            <span className="ml-2 inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: '#38bdf8', opacity: 0.72 }} />
              Rest Day
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="grid grid-flow-col grid-rows-7 gap-1.5 w-max">
            {heatmap.map((d) => (
              <div
                key={d.date}
                title={`${d.date}${d.isOffDay ? ` · Rest/Off Day (${d.offDayReason})` : ''} · ${d.habitsDone} habits · ${formatDuration(d.minutes)}${
                  d.mood ? ` · Mood ${d.mood}/5` : ''
                }`}
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[4px] transition-transform hover:scale-125"
                style={{
                  backgroundColor: d.isOffDay ? '#38bdf8' : d.level === 0 ? 'var(--surface-2)' : 'var(--pos)',
                  opacity: d.isOffDay
                    ? 0.72
                    : d.level === 0
                    ? 1
                    : d.level === 1
                    ? 0.3
                    : d.level === 2
                    ? 0.52
                    : d.level === 3
                    ? 0.78
                    : 1,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Mood & Energy ↔ Habit Correlation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="tile-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-text flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-accent" /> Mood &amp; Energy Trend
            </h2>
            <div className="flex items-center gap-3 text-[10px] text-muted">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--accent)' }} /> Mood
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--pos)' }} /> Energy
              </span>
            </div>
          </div>

          {moodData.series.length < 2 ? (
            <p className="text-xs text-muted py-6 text-center">
              Save at least 2 Day Wrap-Ups to plot mood &amp; energy trends.
            </p>
          ) : (
            (() => {
              const W = 320;
              const H = 120;
              const n = moodData.series.length;
              const toPts = (vals: number[]) =>
                vals
                  .map((v, i) => {
                    const x = n === 1 ? W / 2 : (i / (n - 1)) * (W - 20) + 10;
                    const y = H - 14 - ((v - 1) / 4) * (H - 28);
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ');
              return (
                <div className="space-y-1.5">
                  <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-36">
                    {[1, 2, 3, 4, 5].map((lv) => {
                      const y = H - 14 - ((lv - 1) / 4) * (H - 28);
                      return <line key={lv} x1={10} y1={y} x2={W - 10} y2={y} stroke="var(--border)" strokeDasharray="3 3" />;
                    })}
                    <polyline
                      points={toPts(moodData.series.map((s) => s.energy))}
                      fill="none"
                      stroke="var(--pos)"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <polyline
                      points={toPts(moodData.series.map((s) => s.mood))}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="flex justify-between text-[10px] text-muted px-2">
                    <span>{moodData.series[0]?.label}</span>
                    <span>{moodData.series[moodData.series.length - 1]?.label}</span>
                  </div>
                </div>
              );
            })()
          )}
        </div>

        <div className="tile-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-text">Habit ↔ Mood Impact Insights</h2>
          <p className="text-[11px] text-muted">
            Average Day Wrap-Up mood on days you did vs. skipped each habit.
          </p>
          {moodData.correlations.length === 0 ? (
            <p className="text-xs text-muted py-4">
              Keep logging Day Wrap-Ups &amp; habits to unlock personal mood correlation insights.
            </p>
          ) : (
            <div className="space-y-2.5">
              {moodData.correlations.slice(0, 5).map((c) => (
                <div key={c.habitId} className="p-3 rounded-xl bg-surface-2/60 border border-border/70 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-text truncate">{c.title}</div>
                    <div className="text-[11px] text-muted">
                      Done: {c.avgMoodDone}/5 · Skipped: {c.avgMoodMissed}/5
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                      c.moodDelta >= 0 ? 'bg-pos-soft text-pos' : 'bg-neg-soft text-neg'
                    }`}
                  >
                    {c.moodDelta >= 0 ? `+${c.moodDelta}` : c.moodDelta} mood
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Time Logs with Remove button */}
      <div className="tile-card p-5 space-y-3">
        <h2 className="text-sm font-bold text-text">Recent Time Logs ({state.timeLogs.length})</h2>
        {state.timeLogs.length === 0 ? (
          <p className="text-xs text-muted">No time logs yet. Use the Focus Timer or Log Time Manually above.</p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto custom-scroll pr-1">
            {state.timeLogs.slice(0, 40).map((log) => {
              const cat = state.categories.find((c) => c.id === log.categoryId);
              return (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-2/50 border border-border/70 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-text truncate">{log.label}</div>
                    <div className="text-[11px] text-muted">
                      {log.date} · {cat?.name ?? 'General'} · {formatDuration(log.minutes)} · {log.source}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <ScorecardBadge value={log.scorecard} />
                    <button
                      type="button"
                      onClick={() => onDeleteTimeLog(log.id)}
                      className="p-1.5 rounded-lg text-muted hover:text-neg hover:bg-neg-soft"
                      title="Remove this time log"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
