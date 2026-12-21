import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, Plus, Sparkles, X } from 'lucide-react';
import type { AppState, Habit, IdentityGoal, SavedPlace, TileType, UserProfile } from '../types';
import { DEFAULT_TILES } from '../data/seed';
import { toDateKey, uid } from '../utils/date';
import { TILE_META } from './TileGrid';
import { compactLayout, DESKTOP_COLS } from '../utils/gridLayout';

interface OnboardingWizardProps {
  open: boolean;
  initialProfile?: UserProfile;
  onComplete: (nextState: AppState) => void;
  onLoadDemo: () => void;
  onClose?: () => void; // optional when re-opened from Settings
}

const LIFESTYLE_OPTIONS: { id: UserProfile['lifestyle']; label: string; emoji: string; desc: string }[] = [
  { id: 'student', label: 'Student', emoji: '🎓', desc: 'Classes, study blocks & exams' },
  { id: 'employee', label: 'Employee', emoji: '💼', desc: 'Workday, commute & balance' },
  { id: 'freelancer', label: 'Freelancer', emoji: '💻', desc: 'Flexible schedule & clients' },
  { id: 'entrepreneur', label: 'Founder', emoji: '🚀', desc: 'Deep focus & energy habits' },
  { id: 'homemaker', label: 'Homemaker', emoji: '🏡', desc: 'Home flow & self-care' },
  { id: 'custom', label: 'Custom', emoji: '✨', desc: 'Build from scratch' },
];

const SUGGESTED_GOOD: Record<UserProfile['lifestyle'], { title: string; twoMin: string; block: Habit['routineBlock']; cat: string }[]> = {
  student: [
    { title: 'Drink water on waking', twoMin: 'Take 3 sips right away', block: 'morning', cat: 'health' },
    { title: 'Focused study block', twoMin: 'Open notes & read 1 page', block: 'morning', cat: 'career' },
    { title: 'Revise today’s class notes', twoMin: 'Skim 1 topic summary', block: 'evening', cat: 'mind' },
    { title: '30-min exercise / walk', twoMin: 'Put on shoes & step out', block: 'afternoon', cat: 'health' },
  ],
  employee: [
    { title: 'Drink water on waking', twoMin: 'Fill 1 glass & sip', block: 'morning', cat: 'health' },
    { title: '90-min deep work sprint', twoMin: 'Open doc & write 1 line', block: 'morning', cat: 'career' },
    { title: 'Read 10 pages before sleep', twoMin: 'Read 1 single page', block: 'evening', cat: 'mind' },
    { title: '30-min workout / walk', twoMin: 'Stretch for 2 minutes', block: 'morning', cat: 'health' },
  ],
  freelancer: [
    { title: 'Plan top 3 priorities', twoMin: 'Write #1 priority only', block: 'morning', cat: 'career' },
    { title: '2-hr client deep work', twoMin: 'Mute phone & open task', block: 'morning', cat: 'career' },
    { title: 'Track daily income/expenses', twoMin: 'Log 1 line', block: 'evening', cat: 'finance' },
    { title: 'Walk outside after lunch', twoMin: 'Walk to corner & back', block: 'afternoon', cat: 'health' },
  ],
  entrepreneur: [
    { title: 'Morning hydration & light', twoMin: 'Drink water by window', block: 'morning', cat: 'health' },
    { title: 'High-leverage build block', twoMin: 'Write 1 concrete outcome', block: 'morning', cat: 'career' },
    { title: 'Evening reflection wrap-up', twoMin: 'Write 1 win today', block: 'evening', cat: 'mind' },
    { title: 'Strength / cardio workout', twoMin: '10 pushups or 2-min walk', block: 'afternoon', cat: 'health' },
  ],
  homemaker: [
    { title: 'Morning water & stretch', twoMin: 'Drink 1 glass & stretch', block: 'morning', cat: 'health' },
    { title: '15-min tidy reset', twoMin: 'Clear one surface', block: 'afternoon', cat: 'career' },
    { title: 'Personal reading / hobby', twoMin: 'Read 1 page or 2 min', block: 'evening', cat: 'mind' },
    { title: 'Call or check on family', twoMin: 'Send 1 warm message', block: 'evening', cat: 'social' },
  ],
  custom: [
    { title: 'Drink water on waking', twoMin: 'Take 3 sips right away', block: 'morning', cat: 'health' },
    { title: 'Move body daily', twoMin: '2-minute walk or stretch', block: 'morning', cat: 'health' },
    { title: 'Read or learn something', twoMin: 'Read 1 single page', block: 'evening', cat: 'mind' },
    { title: 'Evening day wrap-up', twoMin: 'Write 1 sentence win', block: 'evening', cat: 'mind' },
  ],
};

const SUGGESTED_BAD = [
  { title: 'Morning doomscrolling in bed', swap: 'Drink water & stretch 2 min' },
  { title: 'Late-night sugary snacks', swap: 'Herbal tea or glass of water' },
  { title: 'Checking phone during work/study', swap: 'Keep phone in another room' },
  { title: 'Staying up past bedtime', swap: 'Set wind-down alarm 30 min prior' },
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  open,
  initialProfile,
  onComplete,
  onLoadDemo,
  onClose,
}) => {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [lifestyle, setLifestyle] = useState<UserProfile['lifestyle'] | null>(null);
  const [wakeTime, setWakeTime] = useState(initialProfile?.wakeTime ?? '07:00');
  const [sleepTime, setSleepTime] = useState(initialProfile?.sleepTime ?? '23:00');
  const [dailyGoalHours, setDailyGoalHours] = useState(
    Math.max(1, Math.round((initialProfile?.dailyGoalMinutes ?? 240) / 60))
  );

  // Good habits
  const [selectedGood, setSelectedGood] = useState<string[]>([]);
  const [customGoodInput, setCustomGoodInput] = useState('');
  const [customGoods, setCustomGoods] = useState<string[]>([]);

  // Bad habits
  const [selectedBad, setSelectedBad] = useState<string[]>([]);
  const [customBadInput, setCustomBadInput] = useState('');
  const [customBads, setCustomBads] = useState<string[]>([]);
  const [noBadHabits, setNoBadHabits] = useState(false);

  // Identities & Places
  const [identityInput, setIdentityInput] = useState('');
  const [identities, setIdentities] = useState<string[]>([]);
  const [placeNames, setPlaceNames] = useState<string[]>([]);
  const [customPlaceInput, setCustomPlaceInput] = useState('');

  // Dashboard Modules
  const [enabledTiles, setEnabledTiles] = useState<TileType[]>(
    DEFAULT_TILES.filter((t) => t.visible).map((t) => t.id)
  );
  const [error, setError] = useState<string | null>(null);

  // Reset wizard cleanly every time it opens (e.g., after Wipe & Start Fresh)
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setName('');
    setLifestyle(null);
    setWakeTime(initialProfile?.wakeTime ?? '07:00');
    setSleepTime(initialProfile?.sleepTime ?? '23:00');
    setDailyGoalHours(Math.max(1, Math.round((initialProfile?.dailyGoalMinutes ?? 240) / 60)));
    setSelectedGood([]);
    setCustomGoodInput('');
    setCustomGoods([]);
    setSelectedBad([]);
    setCustomBadInput('');
    setCustomBads([]);
    setNoBadHabits(false);
    setIdentityInput('');
    setIdentities([]);
    setPlaceNames([]);
    setCustomPlaceInput('');
    setEnabledTiles(DEFAULT_TILES.filter((t) => t.visible).map((t) => t.id));
    setError(null);
  }, [open]);

  if (!open) return null;

  const validateStep = (s: number): string | null => {
    if (s === 0) {
      if (!name.trim()) return 'Please enter your name to continue.';
      if (!lifestyle) return 'Please choose your lifestyle to continue.';
      if (!wakeTime || !sleepTime) return 'Please set both your wake time and sleep time.';
    } else if (s === 1) {
      if (selectedGood.length + customGoods.length === 0) {
        return 'Please pick or add at least 1 good habit you want to build.';
      }
    } else if (s === 2) {
      if (selectedBad.length + customBads.length === 0 && !noBadHabits) {
        return 'Please pick/add a bad habit to break, or select “None right now” below.';
      }
    } else if (s === 3) {
      if (identities.length === 0) {
        return 'Please add at least 1 identity goal (e.g., “I am a consistent reader”).';
      }
      if (placeNames.length === 0) {
        return 'Please select or add at least 1 place you visit regularly (e.g., Home).';
      }
    } else if (s === 4) {
      if (enabledTiles.length === 0) {
        return 'Please keep at least 1 dashboard tile selected.';
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => s + 1);
  };

  const toggleArr = (list: string[], item: string, setter: (v: string[]) => void) => {
    setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const addCustomGood = () => {
    const val = customGoodInput.trim();
    if (!val) return;
    if (!customGoods.includes(val)) setCustomGoods([...customGoods, val]);
    setCustomGoodInput('');
  };

  const addCustomBad = () => {
    const val = customBadInput.trim();
    if (!val) return;
    setNoBadHabits(false);
    setError(null);
    if (!customBads.includes(val)) setCustomBads([...customBads, val]);
    setCustomBadInput('');
  };

  const addIdentity = () => {
    const val = identityInput.trim();
    if (!val) return;
    if (!identities.includes(val)) setIdentities([...identities, val]);
    setIdentityInput('');
  };

  const addPlace = () => {
    const val = customPlaceInput.trim();
    if (!val) return;
    if (!placeNames.includes(val)) setPlaceNames([...placeNames, val]);
    setCustomPlaceInput('');
  };

  const toggleTile = (id: TileType) => {
    setEnabledTiles((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  };

  const finish = () => {
    // Re-validate every step so nothing can ever slip through empty
    for (let i = 0; i < STEPS.length; i++) {
      const err = validateStep(i);
      if (err) {
        setStep(i);
        setError(err);
        return;
      }
    }
    const chosenLifestyle: UserProfile['lifestyle'] = lifestyle ?? 'custom';
    const today = toDateKey();
    const suggestions = SUGGESTED_GOOD[chosenLifestyle];
    const habits: Habit[] = [];

    for (const title of [...selectedGood, ...customGoods]) {
      const match = suggestions.find((s) => s.title === title);
      habits.push({
        id: uid('hab'),
        title,
        kind: 'build',
        scorecard: '+',
        categoryId: match?.cat ?? 'health',
        routineBlock: match?.block ?? 'morning',
        cue: 'After an existing daily anchor',
        craving: 'Pair with something you enjoy',
        twoMinRule: match?.twoMin ?? 'Start with just 2 minutes',
        targetMinutes: 15,
        targetPerWeek: 7,
        coreHabit: habits.length < 3,
        streak: 0,
        bestStreak: 0,
        history: {},
        tierHistory: {},
        numericLogs: {},
        createdAt: today,
        active: true,
      });
    }

    for (const title of [...selectedBad, ...customBads]) {
      const match = SUGGESTED_BAD.find((s) => s.title === title);
      habits.push({
        id: uid('bad'),
        title,
        kind: 'break',
        scorecard: '-',
        categoryId: 'leisure',
        routineBlock: 'anytime',
        cue: 'Notice the trigger right before',
        craving: 'What feeling am I seeking?',
        twoMinRule: 'Pause 2 minutes before acting',
        replacementHabit: match?.swap ?? 'Take 3 deep breaths & drink water',
        streak: 0,
        bestStreak: 0,
        history: {},
        tierHistory: {},
        numericLogs: {},
        createdAt: today,
        active: true,
      });
    }

    const identityGoals: IdentityGoal[] = identities.map((statement) => ({
      id: uid('id'),
      statement,
      categoryId: 'mind',
      targetVotes: 100,
      votes: 0,
    }));

    const places: SavedPlace[] = placeNames.map((pn, idx) => {
      const lower = pn.toLowerCase();
      const kind: SavedPlace['kind'] = lower.includes('home')
        ? 'home'
        : lower.includes('work') || lower.includes('office')
        ? 'work'
        : lower.includes('college') || lower.includes('uni')
        ? 'college'
        : lower.includes('school')
        ? 'school'
        : lower.includes('gym')
        ? 'gym'
        : 'other';
      const colors = ['#4d7c68', '#2563eb', '#6366f1', '#2f855a', '#d97706'];
      return {
        id: uid('place'),
        name: pn,
        kind,
        lat: 0,
        lng: 0,
        radiusMeters: 200,
        color: colors[idx % colors.length],
        isHome: kind === 'home',
      };
    });

    const tiles = compactLayout(
      DEFAULT_TILES.map((t) => ({ ...t, visible: enabledTiles.includes(t.id) })),
      DESKTOP_COLS
    );

    const nextState: AppState = {
      version: 1,
      theme: 'soft',
      profile: {
        name: name.trim(),
        lifestyle: chosenLifestyle,
        wakeTime,
        sleepTime,
        dailyGoalMinutes: dailyGoalHours * 60,
        defaultGeofenceRadius: 200,
        locationAutoEnabled: false,
        simulationMode: false,
        aiProvider: 'offline',
        activeModules: enabledTiles,
        notificationsEnabled: false,
        survivalMode: false,
        monthlyGraceBudget: 3,
        onboardingComplete: true,
      },
      categories: [
        { id: 'career', name: chosenLifestyle === 'student' ? 'Study & Classes' : 'Career & Work', color: '#4d7c68', icon: 'Briefcase' },
        { id: 'health', name: 'Health & Fitness', color: '#2f855a', icon: 'HeartPulse' },
        { id: 'mind', name: 'Mind & Learning', color: '#6366f1', icon: 'BookOpen' },
        { id: 'social', name: 'Family & Friends', color: '#d97706', icon: 'Users' },
        { id: 'finance', name: 'Finance & Admin', color: '#0284c7', icon: 'Wallet' },
        { id: 'leisure', name: 'Rest & Drift', color: '#c0564b', icon: 'Smartphone' },
      ],
      identities: identityGoals,
      habits,
      tasks: [],
      timeLogs: [],
      places,
      trips: [],
      currentPlaceId: places.find((p) => p.isHome)?.id ?? places[0]?.id ?? null,
      isOutOfHouse: false,
      reminders: [],
      wrapUps: {},
      dailyNotes: {},
      timelineBlocks: [],
      offDays: {},
      tiles,
      activeTimer: {
        running: false,
        label: 'Focus Session',
        categoryId: 'career',
        scorecard: '+',
        startedAt: null,
        elapsedMs: 0,
      },
    };

    onComplete(nextState);
  };

  const STEPS = ['About You', 'Good Habits', 'Bad Habits', 'Goals & Places', 'Dashboard'];

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-black/65">
      <div className="tile-card w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 pt-5 pb-3 border-b border-border flex items-start justify-between gap-2 shrink-0">
          <div>
            <div className="flex items-center gap-2 text-accent text-xs font-bold">
              <Sparkles className="w-4 h-4" /> Personalize LifeUpGrade ({step + 1}/{STEPS.length})
            </div>
            <h2 className="text-lg font-extrabold text-text mt-0.5">{STEPS[step]}</h2>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-muted hover:text-text hover:bg-surface-2"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Progress Dots */}
        <div className="px-5 pt-3 flex gap-1.5 shrink-0">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                i <= step ? 'bg-accent' : 'bg-surface-2'
              }`}
            />
          ))}
        </div>

        {/* Step Body */}
        <div className="p-5 overflow-y-auto custom-scroll flex-1 space-y-4">
          {step === 0 && (
            <>
              <p className="text-xs text-muted">
                Every person has a different lifestyle. Answer a few quick questions so LifeUpGrade fits <strong>your</strong> day — zero fake demo data!
              </p>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-text">What should we call you?</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your first name or nickname"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm focus:outline-none focus:border-accent"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-bold text-text">Your current lifestyle</span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {LIFESTYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLifestyle(opt.id)}
                      className={`p-3 rounded-2xl border text-left transition-all ${
                        lifestyle === opt.id
                          ? 'border-accent bg-accent-soft'
                          : 'border-border bg-surface-2/50 hover:border-accent/40'
                      }`}
                    >
                      <div className="text-base">{opt.emoji}</div>
                      <div className="text-xs font-bold text-text mt-1">{opt.label}</div>
                      <div className="text-[10px] text-muted">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-muted">Wake Time</span>
                  <input
                    type="time"
                    value={wakeTime}
                    onChange={(e) => setWakeTime(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-muted">Sleep Time</span>
                  <input
                    type="time"
                    value={sleepTime}
                    onChange={(e) => setSleepTime(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-muted">Focus Goal / day</span>
                  <select
                    value={dailyGoalHours}
                    onChange={(e) => setDailyGoalHours(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                  >
                    {[1, 2, 3, 4, 5, 6, 8].map((h) => (
                      <option key={h} value={h}>
                        {h} hr{h > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <p className="text-xs text-muted">
                Pick a few positive habits you want to <strong>build (+)</strong> or add your own. Start small — even 1 or 2 is great!
              </p>
              <div className="space-y-2">
                {SUGGESTED_GOOD[lifestyle ?? 'custom'].map((s) => {
                  const active = selectedGood.includes(s.title);
                  return (
                    <button
                      key={s.title}
                      type="button"
                      onClick={() => toggleArr(selectedGood, s.title, setSelectedGood)}
                      className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between gap-2 ${
                        active ? 'border-pos bg-pos-soft/50' : 'border-border bg-surface-2/50'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-text">{s.title}</div>
                        <div className="text-[10px] text-muted">2-min starter: {s.twoMin}</div>
                      </div>
                      {active && <Check className="w-4 h-4 text-pos shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <input
                  value={customGoodInput}
                  onChange={(e) => setCustomGoodInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomGood())}
                  placeholder="Add your own habit (e.g., Practice guitar)"
                  className="flex-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                />
                <button
                  type="button"
                  onClick={addCustomGood}
                  className="px-3 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {customGoods.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {customGoods.map((g) => (
                    <span
                      key={g}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pos-soft text-pos text-xs font-semibold"
                    >
                      {g}
                      <button type="button" onClick={() => setCustomGoods(customGoods.filter((x) => x !== g))}>
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <p className="text-xs text-muted">
                Any bad habits you want to <strong>reduce or break (−)</strong>? Pick at least one, add your own, or explicitly mark “None right now”.
              </p>
              <div className="space-y-2">
                {SUGGESTED_BAD.map((s) => {
                  const active = selectedBad.includes(s.title);
                  return (
                    <button
                      key={s.title}
                      type="button"
                      onClick={() => {
                        setNoBadHabits(false);
                        setError(null);
                        toggleArr(selectedBad, s.title, setSelectedBad);
                      }}
                      className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between gap-2 ${
                        active ? 'border-neg bg-neg-soft/50' : 'border-border bg-surface-2/50'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-text">{s.title}</div>
                        <div className="text-[10px] text-muted">Replacement: {s.swap}</div>
                      </div>
                      {active && <Check className="w-4 h-4 text-neg shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <input
                  value={customBadInput}
                  onChange={(e) => setCustomBadInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomBad())}
                  placeholder="Add a custom habit to break"
                  className="flex-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                />
                <button
                  type="button"
                  onClick={addCustomBad}
                  className="px-3 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {customBads.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {customBads.map((g) => (
                    <span
                      key={g}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neg-soft text-neg text-xs font-semibold"
                    >
                      {g}
                      <button type="button" onClick={() => setCustomBads(customBads.filter((x) => x !== g))}>
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setNoBadHabits((prev) => !prev);
                  setSelectedBad([]);
                  setCustomBads([]);
                  setError(null);
                }}
                className={`w-full p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                  noBadHabits
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface-2/40 text-muted hover:text-text'
                }`}
              >
                {noBadHabits ? '✓ None right now — I want to focus on good habits first' : 'None right now (I don’t have any to break yet)'}
              </button>
            </>
          )}

          {step === 3 && (
            <>
              <div className="space-y-2">
                <span className="text-xs font-bold text-text">Who do you want to become? (Identity goals)</span>
                <div className="flex gap-2">
                  <input
                    value={identityInput}
                    onChange={(e) => setIdentityInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addIdentity())}
                    placeholder='e.g., "I am a consistent reader"'
                    className="flex-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                  />
                  <button
                    type="button"
                    onClick={addIdentity}
                    className="px-3 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {identities.map((id) => (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent-soft text-accent text-xs font-semibold"
                    >
                      {id}
                      <button type="button" onClick={() => setIdentities(identities.filter((x) => x !== id))}>
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-border">
                <span className="text-xs font-bold text-text">Places you visit regularly (for auto/manual check-in)</span>
                <div className="flex flex-wrap gap-1.5">
                  {['Home', 'Work', 'College', 'School', 'Gym'].map((pn) => {
                    const active = placeNames.includes(pn);
                    return (
                      <button
                        key={pn}
                        type="button"
                        onClick={() => toggleArr(placeNames, pn, setPlaceNames)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                          active ? 'border-accent bg-accent-soft text-accent' : 'border-border bg-surface-2 text-muted'
                        }`}
                      >
                        {pn}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    value={customPlaceInput}
                    onChange={(e) => setCustomPlaceInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addPlace())}
                    placeholder="Add another place (e.g., Library)"
                    className="flex-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                  />
                  <button
                    type="button"
                    onClick={addPlace}
                    className="px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs font-bold"
                  >
                    Add
                  </button>
                </div>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <p className="text-xs text-muted">
                Keep only the dashboard tiles you want — you can always show, hide, resize, or rearrange them later!
              </p>
              <div className="grid grid-cols-2 gap-2">
                {DEFAULT_TILES.map((t) => {
                  const meta = TILE_META[t.id];
                  const active = enabledTiles.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTile(t.id)}
                      className={`p-3 rounded-2xl border text-left flex items-center gap-2 transition-all ${
                        active ? 'border-accent bg-accent-soft/70' : 'border-border bg-surface-2/40 opacity-65'
                      }`}
                    >
                      <span className="text-lg">{meta.icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-text truncate">{meta.title}</div>
                      </div>
                      {active && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Validation Error */}
        {error && (
          <div className="mx-5 mb-2 px-3.5 py-2 rounded-xl bg-neg-soft border border-neg/30 text-neg text-xs font-semibold shrink-0">
            {error}
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-border bg-surface-2/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          {step === 0 ? (
            <button
              type="button"
              onClick={onLoadDemo}
              className="text-[11px] font-semibold text-muted hover:text-accent underline"
            >
              Load sample demo data instead
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep((s) => s - 1);
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-surface border border-border text-xs font-semibold text-text"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
          )}

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
            >
              Next <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={finish}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-pos text-white text-xs font-bold"
            >
              <Check className="w-4 h-4" /> Start My LifeUpGrade
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
