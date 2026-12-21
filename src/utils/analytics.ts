import type { AppState, Category, Habit, HabitTier, TimeHorizon, TimeLog } from '../types';
import { addDays, toDateKey } from './date';

/**
 * Loop Habit Tracker-inspired forgiving Habit Strength % (0-100).
 * Uses exponential moving consistency over the last 30 days:
 * - missing 1 day gently lowers the score instead of resetting to 0!
 * - `grace` days freeze the score completely.
 * - `mini` gives 65% partial credit, `done` gives 100%, `elite` gives 115% boost.
 */
export function computeHabitStrength(habit: Habit, days = 30, offDays?: Record<string, unknown>): number {
  const today = toDateKey();
  const alpha = 0.14; // smoothing factor
  let score = 0;

  for (let i = days - 1; i >= 0; i--) {
    const dk = addDays(today, -i);
    if (offDays && offDays[dk]) {
      continue; // global Rest / Off Day — zero penalty, strength frozen!
    }
    const tier: HabitTier | undefined = habit.tierHistory?.[dk];
    if (tier === 'grace') {
      continue; // protected grace day — preserves strength!
    }
    let val = 0;
    if (tier === 'elite') val = 1.15;
    else if (tier === 'done') val = 1.0;
    else if (tier === 'mini') val = 0.65;
    else if (habit.history[dk] === true) val = 1.0;
    else val = 0;

    score = score * (1 - alpha) + val * alpha;
  }

  return Math.max(0, Math.min(100, Math.round(score * 100)));
}

export function countGraceDaysThisMonth(state: AppState): number {
  const monthPrefix = toDateKey().slice(0, 7); // YYYY-MM
  const graceDates = new Set<string>();
  for (const h of state.habits) {
    for (const [dk, tier] of Object.entries(h.tierHistory ?? {})) {
      if (dk.startsWith(monthPrefix) && tier === 'grace') {
        graceDates.add(`${h.id}:${dk}`);
      }
    }
  }
  return graceDates.size;
}

export function countWeeklyCompletions(habit: Habit): number {
  const today = toDateKey();
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const dk = addDays(today, -i);
    const tier = habit.tierHistory?.[dk];
    if (tier === 'mini' || tier === 'done' || tier === 'elite' || tier === 'grace' || habit.history[dk] === true) {
      count++;
    }
  }
  return count;
}

export interface HeatmapDay {
  date: string;
  level: 0 | 1 | 2 | 3 | 4;
  habitsDone: number;
  minutes: number;
  scoreRatio: number;
  mood?: number;
  isOffDay?: boolean;
  offDayReason?: string;
}

export function computeActivityHeatmap(state: AppState, days = 112): HeatmapDay[] {
  const today = toDateKey();
  const activeBuildCount = Math.max(1, state.habits.filter((h) => h.active && h.kind === 'build').length);
  const logsByDate: Record<string, number> = {};
  for (const l of state.timeLogs) {
    logsByDate[l.date] = (logsByDate[l.date] || 0) + l.minutes;
  }

  const out: HeatmapDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const dk = addDays(today, -i);
    const offEntry = state.offDays?.[dk];
    const score = computeDailyAtomicScore(state, dk);
    const minutes = logsByDate[dk] || 0;
    const habitPct = score.completedHabits / activeBuildCount;
    const activitySignal = habitPct * 0.65 + Math.min(1, minutes / 240) * 0.35;

    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (activitySignal > 0.72) level = 4;
    else if (activitySignal > 0.48) level = 3;
    else if (activitySignal > 0.25) level = 2;
    else if (activitySignal > 0.05 || score.positive > 0 || minutes > 0) level = 1;

    out.push({
      date: dk,
      level,
      habitsDone: score.completedHabits,
      minutes,
      scoreRatio: score.ratio,
      mood: state.wrapUps[dk]?.mood,
      isOffDay: !!offEntry,
      offDayReason: offEntry?.reason,
    });
  }
  return out;
}

export interface HabitMoodCorrelation {
  habitId: string;
  title: string;
  avgMoodDone: number;
  avgMoodMissed: number;
  moodDelta: number;
  avgEnergyDone: number;
  daysSampled: number;
}

export function computeMoodCorrelations(state: AppState): {
  series: { date: string; label: string; mood: number; energy: number; habitPct: number }[];
  correlations: HabitMoodCorrelation[];
} {
  const wraps = Object.values(state.wrapUps).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
  const activeBuild = state.habits.filter((h) => h.active && h.kind === 'build');
  const denom = Math.max(1, activeBuild.length);

  const series = wraps.map((w) => {
    const done = activeBuild.filter((h) => {
      const t = h.tierHistory?.[w.date];
      return h.history[w.date] === true || t === 'mini' || t === 'done' || t === 'elite';
    }).length;
    return {
      date: w.date,
      label: w.date.slice(5),
      mood: w.mood,
      energy: w.energy,
      habitPct: Math.round((done / denom) * 100),
    };
  });

  const correlations: HabitMoodCorrelation[] = [];
  for (const h of activeBuild) {
    let moodDoneSum = 0;
    let moodDoneN = 0;
    let moodMissSum = 0;
    let moodMissN = 0;
    let energyDoneSum = 0;

    for (const w of wraps) {
      const t = h.tierHistory?.[w.date];
      const did = h.history[w.date] === true || t === 'mini' || t === 'done' || t === 'elite';
      if (did) {
        moodDoneSum += w.mood;
        energyDoneSum += w.energy;
        moodDoneN++;
      } else {
        moodMissSum += w.mood;
        moodMissN++;
      }
    }

    if (moodDoneN > 0 && moodMissN > 0) {
      const avgDone = moodDoneSum / moodDoneN;
      const avgMiss = moodMissSum / moodMissN;
      correlations.push({
        habitId: h.id,
        title: h.title,
        avgMoodDone: Number(avgDone.toFixed(1)),
        avgMoodMissed: Number(avgMiss.toFixed(1)),
        moodDelta: Number((avgDone - avgMiss).toFixed(2)),
        avgEnergyDone: Number((energyDoneSum / moodDoneN).toFixed(1)),
        daysSampled: moodDoneN + moodMissN,
      });
    }
  }

  correlations.sort((a, b) => b.moodDelta - a.moodDelta);
  return { series, correlations };
}

export interface HorizonBucket {
  label: string;
  minutes: number;
  byCategory: Record<string, number>;
}

export interface HorizonSummary {
  horizon: TimeHorizon;
  title: string;
  subtitle: string;
  totalMinutes: number;
  posMinutes: number;
  negMinutes: number;
  neuMinutes: number;
  dailyAvgMinutes: number;
  buckets: HorizonBucket[];
  categoryTotals: { category: Category; minutes: number; pct: number }[];
  compoundMultiplier: number; // projected 1% growth over this horizon
  projectedBetterPercent: number;
}

/**
 * James Clear's Atomic Habits compound formula:
 * 1.01^n for daily 1% improvement, 0.99^n for daily 1% decline.
 */
export function compoundValue(days: number, dailyRate = 0.01): number {
  return Math.pow(1 + dailyRate, days);
}

export function computeDailyAtomicScore(state: AppState, dateKey: string): {
  positive: number;
  negative: number;
  neutral: number;
  ratio: number; // -1 to +1
  effectiveDelta: number; // e.g., +0.01 means +1% day
  completedHabits: number;
  totalBuildHabits: number;
} {
  let pos = 0;
  let neg = 0;
  let neu = 0;
  let completedBuild = 0;
  const activeBuild = state.habits.filter((h) => h.active && h.kind === 'build');
  const activeBreak = state.habits.filter((h) => h.active && h.kind === 'break');

  for (const h of activeBuild) {
    if (h.history[dateKey]) {
      completedBuild++;
      if (h.scorecard === '+') pos++;
      else if (h.scorecard === '-') neg++;
      else neu++;
    }
  }
  for (const h of activeBreak) {
    // true in history means avoided (positive win!), false explicitly means slipped
    if (h.history[dateKey] === true) pos++;
    else if (h.history[dateKey] === false) neg++;
  }

  for (const t of state.tasks) {
    if (t.date === dateKey && t.done) {
      if (t.scorecard === '+') pos++;
      else if (t.scorecard === '-') neg++;
      else neu++;
    }
  }

  const total = pos + neg + neu;
  const ratio = total > 0 ? (pos - neg) / total : 0;
  // Scale daily delta smoothly between -1% and +1.2%
  const effectiveDelta = total > 0 ? Math.max(-0.01, Math.min(0.012, ratio * 0.011)) : 0;

  return {
    positive: pos,
    negative: neg,
    neutral: neu,
    ratio,
    effectiveDelta,
    completedHabits: completedBuild,
    totalBuildHabits: activeBuild.length,
  };
}

export function computeStreakCompound(state: AppState): {
  currentMultiplier: number;
  thirtyDayProjection: number;
  yearProjection: number;
  fiveYearProjection: number;
  activeDays: number;
} {
  const today = toDateKey();
  let multiplier = 1;
  let activeDays = 0;
  for (let i = 29; i >= 0; i--) {
    const dk = addDays(today, -i);
    const s = computeDailyAtomicScore(state, dk);
    if (s.positive + s.negative + s.neutral > 0) {
      activeDays++;
      multiplier *= 1 + s.effectiveDelta;
    }
  }
  return {
    currentMultiplier: multiplier,
    thirtyDayProjection: compoundValue(30, 0.01),
    yearProjection: compoundValue(365, 0.01), // 37.78x!
    fiveYearProjection: compoundValue(365 * 5, 0.01),
    activeDays,
  };
}

function sumLogs(logs: TimeLog[]) {
  let total = 0;
  let pos = 0;
  let neg = 0;
  let neu = 0;
  const byCat: Record<string, number> = {};
  for (const l of logs) {
    total += l.minutes;
    byCat[l.categoryId] = (byCat[l.categoryId] || 0) + l.minutes;
    if (l.scorecard === '+') pos += l.minutes;
    else if (l.scorecard === '-') neg += l.minutes;
    else neu += l.minutes;
  }
  return { total, pos, neg, neu, byCat };
}

export function aggregateByHorizon(state: AppState, horizon: TimeHorizon): HorizonSummary {
  const today = toDateKey();
  const now = new Date();
  const buckets: HorizonBucket[] = [];
  let filtered: TimeLog[] = [];
  let title = '';
  let subtitle = '';
  let daysCount = 1;
  let compoundDays = 1;

  if (horizon === 'daily') {
    title = 'Daily Time Breakdown';
    subtitle = 'Today across categories & Scorecard impact';
    daysCount = 1;
    compoundDays = 1;
    filtered = state.timeLogs.filter((l) => l.date === today);
    const byCat = sumLogs(filtered).byCat;
    for (const cat of state.categories) {
      const m = byCat[cat.id] || 0;
      if (m > 0) {
        buckets.push({ label: cat.name.split(' ')[0], minutes: m, byCategory: { [cat.id]: m } });
      }
    }
    if (buckets.length === 0) {
      buckets.push({ label: 'Today', minutes: 0, byCategory: {} });
    }
  } else if (horizon === 'weekly') {
    title = 'Weekly Time Overview';
    subtitle = 'Last 7 days logged activity';
    daysCount = 7;
    compoundDays = 7;
    const keys: string[] = [];
    for (let i = 6; i >= 0; i--) keys.push(addDays(today, -i));
    filtered = state.timeLogs.filter((l) => keys.includes(l.date));
    for (const dk of keys) {
      const [y, m, d] = dk.split('-').map(Number);
      const label = new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short' });
      const dayLogs = filtered.filter((l) => l.date === dk);
      const s = sumLogs(dayLogs);
      buckets.push({ label, minutes: s.total, byCategory: s.byCat });
    }
  } else if (horizon === 'monthly') {
    title = 'Monthly Time Overview';
    subtitle = 'Last 30 days grouped into weeks';
    daysCount = 30;
    compoundDays = 30;
    const keys = new Set<string>();
    for (let i = 29; i >= 0; i--) keys.add(addDays(today, -i));
    filtered = state.timeLogs.filter((l) => keys.has(l.date));
    for (let w = 0; w < 5; w++) {
      const start = 29 - w * 6;
      const chunk: string[] = [];
      for (let d = 0; d < 6 && start - d >= 0; d++) {
        chunk.push(addDays(today, -(start - d)));
      }
      const logs = filtered.filter((l) => chunk.includes(l.date));
      const s = sumLogs(logs);
      buckets.push({ label: `Wk ${w + 1}`, minutes: s.total, byCategory: s.byCat });
    }
  } else if (horizon === 'yearly') {
    title = 'Yearly Time Horizon';
    subtitle = '12-month view (recorded + rolling pace)';
    daysCount = 365;
    compoundDays = 365;
    const year = now.getFullYear();
    filtered = state.timeLogs.filter((l) => l.date.startsWith(String(year)));
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    for (let mo = 0; mo < 12; mo++) {
      const prefix = `${year}-${String(mo + 1).padStart(2, '0')}`;
      const logs = filtered.filter((l) => l.date.startsWith(prefix));
      const s = sumLogs(logs);
      buckets.push({ label: monthNames[mo], minutes: s.total, byCategory: s.byCat });
    }
  } else if (horizon === '5year') {
    title = '5-Year Life Investment';
    subtitle = 'Actual logs & projected hours at current daily pace';
    daysCount = 365 * 5;
    compoundDays = 365 * 5;
    const curYear = now.getFullYear();
    const recent30 = state.timeLogs.filter((l) => l.date >= addDays(today, -29));
    const recentSum = sumLogs(recent30);
    const activeDaySet = new Set(recent30.map((l) => l.date));
    const denom = Math.max(1, activeDaySet.size);
    const dailyPace = recentSum.total / denom;

    for (let offset = 0; offset < 5; offset++) {
      const yr = curYear + offset;
      const actual = sumLogs(state.timeLogs.filter((l) => l.date.startsWith(String(yr))));
      if (offset === 0) {
        // combine actual so far + projected remainder at current pace
        const byCat: Record<string, number> = { ...actual.byCat };
        buckets.push({
          label: `${yr}${offset === 0 ? '*' : ''}`,
          minutes: actual.total,
          byCategory: byCat,
        });
      } else {
        const projectedTotal = Math.round(dailyPace * 365 * (1 + offset * 0.04));
        const byCat: Record<string, number> = {};
        Object.entries(recentSum.byCat).forEach(([cid, m]) => {
          byCat[cid] = Math.round((m / denom) * 365 * (1 + offset * 0.04));
        });
        buckets.push({ label: String(yr), minutes: projectedTotal, byCategory: byCat });
      }
    }
    filtered = state.timeLogs;
  } else {
    title = '10-Year Decade Horizon';
    subtitle = 'Long-term life craft projection at your daily pace';
    daysCount = 365 * 10;
    compoundDays = 365 * 10;
    const curYear = now.getFullYear();
    const recent30 = state.timeLogs.filter((l) => l.date >= addDays(today, -29));
    const recentSum = sumLogs(recent30);
    const activeDaySet = new Set(recent30.map((l) => l.date));
    const denom = Math.max(1, activeDaySet.size);
    const dailyPace = recentSum.total / denom;

    for (let offset = 0; offset < 10; offset++) {
      const yr = curYear + offset;
      const projectedTotal = Math.round(dailyPace * 365 * (1 + offset * 0.03));
      const byCat: Record<string, number> = {};
      Object.entries(recentSum.byCat).forEach(([cid, m]) => {
        byCat[cid] = Math.round((m / denom) * 365 * (1 + offset * 0.03));
      });
      buckets.push({ label: `'${String(yr).slice(2)}`, minutes: projectedTotal, byCategory: byCat });
    }
    filtered = state.timeLogs;
  }

  const bucketTotal = buckets.reduce((a, b) => a + b.minutes, 0);
  const logSummary = sumLogs(filtered);
  const catMap: Record<string, number> = {};
  if (horizon === '5year' || horizon === 'decade') {
    for (const b of buckets) {
      for (const [cid, m] of Object.entries(b.byCategory)) {
        catMap[cid] = (catMap[cid] || 0) + m;
      }
    }
  } else {
    Object.assign(catMap, logSummary.byCat);
  }

  const totalForPct = Math.max(1, Object.values(catMap).reduce((a, b) => a + b, 0));
  const categoryTotals = state.categories
    .map((category) => ({
      category,
      minutes: catMap[category.id] || 0,
      pct: Math.round(((catMap[category.id] || 0) / totalForPct) * 100),
    }))
    .filter((c) => c.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);

  const mult = compoundDays <= 365 ? compoundValue(compoundDays, 0.01) : compoundValue(365, 0.01);

  return {
    horizon,
    title,
    subtitle,
    totalMinutes: horizon === '5year' || horizon === 'decade' ? bucketTotal : logSummary.total,
    posMinutes: logSummary.pos,
    negMinutes: logSummary.neg,
    neuMinutes: logSummary.neu,
    dailyAvgMinutes:
      horizon === 'daily'
        ? logSummary.total
        : horizon === 'weekly' || horizon === 'monthly'
        ? Math.round(logSummary.total / daysCount)
        : Math.round(bucketTotal / Math.max(1, daysCount)),
    buckets,
    categoryTotals,
    compoundMultiplier: mult,
    projectedBetterPercent: Math.round((mult - 1) * 100),
  };
}
