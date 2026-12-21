import React, { useState } from 'react';
import {
  BatteryLow,
  CheckCircle2,
  Circle,
  Flame,
  Minus,
  Play,
  Plus,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AppState, Habit, HabitKind, HabitTier, RoutineBlock, ScorecardRating } from '../../types';
import { addDays, toDateKey, uid } from '../../utils/date';
import { computeHabitStrength, countGraceDaysThisMonth, countWeeklyCompletions } from '../../utils/analytics';
import { ScorecardBadge, ScorecardSelector } from '../ScorecardBadge';
import { RoutinePlayerModal } from '../RoutinePlayerModal';

interface HabitsViewProps {
  state: AppState;
  onToggleToday: (habitId: string) => void;
  onSetTierToday: (habitId: string, tier: HabitTier) => void;
  onAdjustNumericToday: (habitId: string, delta: number) => void;
  onToggleSurvivalMode: () => void;
  onMarkSlip: (habitId: string) => void;
  onSetScorecard: (habitId: string, rating: ScorecardRating) => void;
  onAddHabit: (habit: Habit) => void;
  onDeleteHabit: (habitId: string) => void;
}

const BLOCK_LABELS: Record<RoutineBlock, string> = {
  morning: 'Morning Routine',
  afternoon: 'Afternoon Routine',
  evening: 'Evening Routine',
  anytime: 'Anytime',
};

const TIER_CHIPS: { id: HabitTier; label: string; color: string }[] = [
  { id: 'mini', label: 'Mini', color: 'var(--accent-2)' },
  { id: 'done', label: 'Done', color: 'var(--pos)' },
  { id: 'elite', label: 'Elite', color: 'var(--accent)' },
  { id: 'grace', label: 'Grace', color: '#38bdf8' },
];

export const HabitsView: React.FC<HabitsViewProps> = ({
  state,
  onToggleToday,
  onSetTierToday,
  onAdjustNumericToday,
  onToggleSurvivalMode,
  onMarkSlip,
  onSetScorecard,
  onAddHabit,
  onDeleteHabit,
}) => {
  const today = toDateKey();
  const [filterKind, setFilterKind] = useState<'all' | HabitKind>('all');
  const [showForm, setShowForm] = useState(false);
  const [playerBlock, setPlayerBlock] = useState<RoutineBlock | null>(null);

  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<HabitKind>('build');
  const [scorecard, setScorecard] = useState<ScorecardRating>('+');
  const [categoryId, setCategoryId] = useState(state.categories[0]?.id ?? 'health');
  const [identityId, setIdentityId] = useState(state.identities[0]?.id ?? '');
  const [routineBlock, setRoutineBlock] = useState<RoutineBlock>('morning');
  const [cue, setCue] = useState('');
  const [craving, setCraving] = useState('');
  const [twoMinRule, setTwoMinRule] = useState('');
  const [replacementHabit, setReplacementHabit] = useState('');
  const [targetMinutes, setTargetMinutes] = useState(15);
  const [targetPerWeek, setTargetPerWeek] = useState(7);
  const [unit, setUnit] = useState('');
  const [targetAmount, setTargetAmount] = useState(10);
  const [coreHabit, setCoreHabit] = useState(false);

  const last7Keys = Array.from({ length: 7 }, (_, i) => addDays(today, -(6 - i)));
  const graceUsed = countGraceDaysThisMonth(state);
  const graceBudget = state.profile.monthlyGraceBudget ?? 3;
  const survival = !!state.profile.survivalMode;
  const todayOff = state.offDays?.[today];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddHabit({
      id: uid('hab'),
      title: title.trim(),
      kind,
      scorecard,
      categoryId,
      identityId: identityId || undefined,
      routineBlock,
      cue: cue.trim() || 'After an existing daily anchor',
      craving: craving.trim() || 'Pair with something enjoyable',
      twoMinRule: twoMinRule.trim() || 'Start with just 2 minutes',
      replacementHabit: kind === 'break' ? replacementHabit.trim() || 'Take 3 deep breaths' : undefined,
      targetMinutes,
      targetPerWeek,
      unit: unit.trim() || undefined,
      targetAmount: unit.trim() ? targetAmount : undefined,
      coreHabit,
      streak: 0,
      bestStreak: 0,
      history: {},
      tierHistory: {},
      numericLogs: {},
      createdAt: today,
      active: true,
    });
    setTitle('');
    setCue('');
    setCraving('');
    setTwoMinRule('');
    setReplacementHabit('');
    setUnit('');
    setCoreHabit(false);
    setShowForm(false);
  };

  let visible = state.habits.filter((h) => filterKind === 'all' || h.kind === filterKind);
  if (survival) {
    const cores = visible.filter((h) => h.coreHabit);
    if (cores.length > 0) visible = cores;
  }

  return (
    <div className="space-y-5 animate-in pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Habits &amp; Scorecard</h1>
          <p className="text-xs text-muted">
            Forgiving <strong>Habit Strength %</strong>, <strong>Mini / Done / Elite</strong> partial credit, and <strong>Grace Days</strong> so one hard day never erases progress.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSurvivalMode}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
              survival
                ? 'bg-accent-2 text-white border-accent-2 shadow-sm'
                : 'bg-surface border-border text-text hover:border-accent'
            }`}
            title="Collapse view to your core 2-minute non-negotiables"
          >
            <BatteryLow className="w-4 h-4" />
            {survival ? 'Survival Mode: ON' : 'Low-Energy Mode'}
          </button>
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold hover:opacity-90"
          >
            <Plus className="w-4 h-4" /> New Habit
          </button>
        </div>
      </div>

      {/* Survival Mode Banner + Guided Flow Player Launchers + Grace Days */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="tile-card p-3.5 lg:col-span-2 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs">
            <span className="font-bold text-text">Guided Routine Flow:</span>{' '}
            <span className="text-muted">Auto-advancing timer for your habits</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['morning', 'afternoon', 'evening'] as RoutineBlock[]).map((blk) => (
              <button
                key={blk}
                type="button"
                onClick={() => setPlayerBlock(blk)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-accent-soft text-accent text-xs font-bold hover:opacity-85 capitalize"
              >
                <Play className="w-3 h-3" /> {blk}
              </button>
            ))}
          </div>
        </div>

        <div className="tile-card p-3.5 flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-text">
            <Snowflake className="w-4 h-4 text-sky-400" /> Monthly Grace Days
          </span>
          <span className="px-2.5 py-1 rounded-full bg-surface-2 font-bold text-text">
            {graceUsed} / {graceBudget} used
          </span>
        </div>
      </div>

      {todayOff && (
        <div className="px-4 py-3 rounded-2xl bg-sky-500/12 border border-sky-400/35 text-xs text-text">
          <strong>Rest / Off Day today</strong> — All streaks &amp; Habit Strength % are safely frozen. Nothing is required; anything you check off today counts as a joyful bonus!
        </div>
      )}

      {survival && (
        <div className="px-4 py-3 rounded-2xl bg-accent-soft border border-accent/30 text-xs text-text flex items-center justify-between gap-2">
          <span>
            <strong>Survival Mode Active:</strong> Showing only your core anchor habits. Even doing the <strong>Mini (2-min)</strong> version keeps your momentum alive today!
          </span>
          <button
            type="button"
            onClick={onToggleSurvivalMode}
            className="text-xs font-bold text-accent hover:underline shrink-0"
          >
            Show All
          </button>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="tile-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-accent" /> Design with the 4 Laws of Behavior Change
            </h2>
            <div className="inline-flex rounded-xl p-0.5 bg-surface-2 border border-border">
              {(['build', 'break'] as HabitKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setKind(k);
                    setScorecard(k === 'build' ? '+' : '-');
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    kind === k ? 'bg-accent text-[var(--accent-text)]' : 'text-muted'
                  }`}
                >
                  {k === 'build' ? 'Build Good Habit' : 'Break Bad Habit'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-[11px] font-semibold text-muted">Habit Name</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={kind === 'build' ? 'e.g., Practice guitar 15 min' : 'e.g., Late-night YouTube binge'}
                className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm focus:outline-none focus:border-accent"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-muted">Routine Block</span>
              <select
                value={routineBlock}
                onChange={(e) => setRoutineBlock(e.target.value as RoutineBlock)}
                className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm"
              >
                {Object.entries(BLOCK_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-muted">1. Make it Obvious (Cue)</span>
              <input
                value={cue}
                onChange={(e) => setCue(e.target.value)}
                placeholder="After I pour morning coffee..."
                className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-muted">2. Make it Attractive (Craving)</span>
              <input
                value={craving}
                onChange={(e) => setCraving(e.target.value)}
                placeholder="Bundle with favorite music..."
                className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-muted">3. Make it Easy (2-Minute Rule)</span>
              <input
                value={twoMinRule}
                onChange={(e) => setTwoMinRule(e.target.value)}
                placeholder="Literally do 2 minutes to start..."
                className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-muted">Category</span>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
              >
                {state.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-muted">Identity Vote Link</span>
              <select
                value={identityId}
                onChange={(e) => setIdentityId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
              >
                <option value="">None</option>
                {state.identities.map((idg) => (
                  <option key={idg.id} value={idg.id}>
                    {idg.statement}
                  </option>
                ))}
              </select>
            </label>
            {kind === 'break' ? (
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-muted">Healthy Replacement Habit</span>
                <input
                  value={replacementHabit}
                  onChange={(e) => setReplacementHabit(e.target.value)}
                  placeholder="Read 1 page or drink water"
                  className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                />
              </label>
            ) : (
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-muted">Days / Week Goal</span>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={targetPerWeek}
                  onChange={(e) => setTargetPerWeek(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                />
              </label>
            )}

            {kind === 'build' && (
              <>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-muted">Partial Unit (optional)</span>
                  <input
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="e.g., pages, ml, min"
                    className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-muted">Target Amount</span>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs text-text pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={coreHabit}
                    onChange={(e) => setCoreHabit(e.target.checked)}
                  />
                  Core habit (keep visible in Survival Mode)
                </label>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted">Scorecard:</span>
              <ScorecardSelector value={scorecard} onChange={setScorecard} />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-surface-2 text-text"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-xs font-bold bg-accent text-[var(--accent-text)]"
              >
                Save Habit
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="flex gap-2">
        {(['all', 'build', 'break'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilterKind(k)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              filterKind === k
                ? 'bg-accent text-[var(--accent-text)] border-accent'
                : 'bg-surface border-border text-muted hover:text-text'
            }`}
          >
            {k === 'all' ? 'All Habits' : k === 'build' ? 'Build (+)' : 'Break (−)'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {visible.map((h) => {
          const tierToday: HabitTier = h.tierHistory?.[today] ?? (h.history[today] ? 'done' : 'none');
          const done = tierToday !== 'none' && h.history[today] !== false;
          const strength = computeHabitStrength(h, 30, state.offDays);
          const wkCount = countWeeklyCompletions(h);
          const wkTarget = h.targetPerWeek ?? 7;
          const cat = state.categories.find((c) => c.id === h.categoryId);
          const numericToday = h.numericLogs?.[today] ?? 0;

          return (
            <div key={h.id} className="tile-card p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  {h.kind === 'build' ? (
                    <button
                      type="button"
                      onClick={() => onToggleToday(h.id)}
                      className="mt-0.5 shrink-0"
                    >
                      {done ? (
                        <CheckCircle2 className="w-6 h-6 text-pos" />
                      ) : (
                        <Circle className="w-6 h-6 text-muted hover:text-accent" />
                      )}
                    </button>
                  ) : (
                    <ShieldCheck className="w-6 h-6 text-neg mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-text">{h.title}</span>
                      <ScorecardBadge
                        value={h.scorecard}
                        showLabel
                        onChange={(next) => onSetScorecard(h.id, next)}
                      />
                      {h.coreHabit && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-accent-soft text-accent">
                          Core
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-muted mt-0.5">
                      {BLOCK_LABELS[h.routineBlock]} · {cat?.name} · {wkCount}/{wkTarget} this wk
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-accent-soft text-accent">
                    <Flame className="w-3.5 h-3.5" /> {h.streak}d
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteHabit(h.id)}
                    className="p-1.5 rounded-lg text-muted hover:text-neg hover:bg-neg-soft"
                    title="Delete habit"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Forgiving Habit Strength Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted">Habit Strength (forgiving 30d score)</span>
                  <strong className="text-text">{strength}%</strong>
                </div>
                <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${strength}%`,
                      background: strength >= 70 ? 'var(--pos)' : strength >= 40 ? 'var(--accent)' : 'var(--accent-2)',
                    }}
                  />
                </div>
              </div>

              {/* Tiered Partial Logging + Numeric Counter for Build Habits */}
              {h.kind === 'build' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex flex-wrap gap-1.5">
                    {TIER_CHIPS.map((chip) => {
                      const active = tierToday === chip.id;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => onSetTierToday(h.id, active ? 'none' : chip.id)}
                          style={active ? { backgroundColor: chip.color, color: '#fff' } : undefined}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all ${
                            active
                              ? 'border-transparent shadow-sm'
                              : 'bg-surface-2 border-border text-muted hover:text-text'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>

                  {h.unit && (
                    <div className="inline-flex items-center gap-1.5 bg-surface-2 border border-border rounded-xl px-1.5 py-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => onAdjustNumericToday(h.id, -(h.unit === 'ml' ? 100 : 5))}
                        className="p-0.5 rounded hover:bg-surface text-muted hover:text-text"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-bold text-text min-w-[54px] text-center">
                        {numericToday}/{h.targetAmount ?? ''} {h.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAdjustNumericToday(h.id, h.unit === 'ml' ? 100 : 5)}
                        className="p-0.5 rounded hover:bg-surface text-muted hover:text-text"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] bg-surface-2/60 p-3 rounded-xl">
                <div>
                  <span className="font-semibold text-text">Cue:</span>{' '}
                  <span className="text-muted">{h.cue}</span>
                </div>
                <div>
                  <span className="font-semibold text-text">2-Min Rule:</span>{' '}
                  <span className="text-muted">{h.twoMinRule}</span>
                </div>
                {h.kind === 'break' && h.replacementHabit && (
                  <div className="sm:col-span-2">
                    <span className="font-semibold text-pos">Replacement:</span>{' '}
                    <span className="text-muted">{h.replacementHabit}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  {last7Keys.map((dk) => {
                    const t = h.tierHistory?.[dk];
                    const hit = h.history[dk] === true;
                    const slipped = h.history[dk] === false;
                    const bg =
                      t === 'grace'
                        ? 'bg-sky-500 text-white'
                        : t === 'elite'
                        ? 'bg-accent text-[var(--accent-text)]'
                        : t === 'mini'
                        ? 'bg-accent-2 text-white'
                        : hit
                        ? 'bg-pos text-white'
                        : slipped
                        ? 'bg-neg text-white'
                        : 'bg-surface-2 text-muted';
                    return (
                      <div
                        key={dk}
                        title={`${dk}${t ? ` · ${t}` : ''}`}
                        className={`w-6 h-6 rounded-lg text-[9px] font-bold flex items-center justify-center ${bg}`}
                      >
                        {t === 'grace' ? '❄' : dk.slice(8)}
                      </div>
                    );
                  })}
                </div>
                {h.kind === 'break' && (
                  <button
                    type="button"
                    onClick={() => onMarkSlip(h.id)}
                    className="text-xs font-semibold px-3 py-1 rounded-xl bg-neg-soft text-neg hover:opacity-85"
                  >
                    Record Slip
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <RoutinePlayerModal
        open={playerBlock !== null}
        block={playerBlock ?? 'morning'}
        habits={state.habits}
        onClose={() => setPlayerBlock(null)}
        onCompleteHabit={(id) => onSetTierToday(id, 'done')}
      />
    </div>
  );
};
