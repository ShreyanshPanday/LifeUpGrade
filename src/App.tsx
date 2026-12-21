import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BatteryLow,
  Bell,
  BellOff,
  CalendarClock,
  CalendarOff,
  CheckSquare,
  Flame,
  LayoutGrid,
  MapPin,
  Moon,
  Move,
  Palette,
  PlusSquare,
  Settings,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AppState,
  DayWrapUp,
  Habit,
  HabitTier,
  IdentityGoal,
  OffDayEntry,
  SavedPlace,
  ScorecardRating,
  SmartReminder,
  TaskItem,
  ThemeId,
  TileLayoutItem,
  TimeLog,
  TimelineBlock,
  ToastItem,
  UserProfile,
  ViewId,
} from './types';
import { createSeedState } from './data/seed';
import { applyTheme } from './themes/themes';
import {
  clearAllStoredData,
  createCleanState,
  flushSaveState,
  loadStateFromIDB,
  loadStateSync,
  saveState,
} from './utils/storage';
import { formatStopwatch, toDateKey, uid } from './utils/date';
import { TileGrid } from './components/TileGrid';
import { TileGalleryModal } from './components/TileGalleryModal';
import { ThemePickerModal } from './components/ThemePickerModal';
import { OffDayModal, OFF_DAY_REASONS } from './components/OffDayModal';
import { OnboardingWizard } from './components/OnboardingWizard';
import { DashboardTileContent } from './components/tiles/DashboardTiles';
import { HabitsView } from './components/views/HabitsView';
import { TimelineView } from './components/views/TimelineView';
import { TasksView } from './components/views/TasksView';
import { LocationsView } from './components/views/LocationsView';
import { RemindersView } from './components/views/RemindersView';
import { WrapUpView } from './components/views/WrapUpView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { SettingsView } from './components/views/SettingsView';
import { useGeofence } from './hooks/useGeofence';
import { useReminders } from './hooks/useReminders';
import {
  checkNotificationPermissionAsync,
  getNotificationPermission,
  requestSystemNotificationPermission,
  showSystemNotification,
  syncNativeTimeReminders,
  type SystemNotificationPermission,
} from './utils/notifications';

const NAV_ITEMS: { id: ViewId; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'timeline', label: 'Timeline', icon: CalendarClock },
  { id: 'habits', label: 'Habits', icon: Flame },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'locations', label: 'Places', icon: MapPin },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'wrapup', label: 'Wrap-Up', icon: Moon },
  { id: 'analytics', label: 'Time', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [state, setState] = useState<AppState>(() => loadStateSync() ?? createCleanState());
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    const saved = loadStateSync();
    return !saved || saved.profile?.onboardingComplete === false;
  });
  const [view, setView] = useState<ViewId>(() => {
    if (typeof window !== 'undefined') {
      const v = new URLSearchParams(window.location.search).get('view') as ViewId | null;
      if (v && NAV_ITEMS.some((i) => i.id === v)) return v;
    }
    return 'dashboard';
  });
  const [editTiles, setEditTiles] = useState(false);
  const [showTileGallery, setShowTileGallery] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [showOffDayModal, setShowOffDayModal] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastCoords, setLastCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [notifPerm, setNotifPerm] = useState<SystemNotificationPermission>(() => getNotificationPermission());
  const [lastNotifDetail, setLastNotifDetail] = useState<string | null>(null);

  // Hydrate from IndexedDB if localStorage was empty
  useEffect(() => {
    if (!loadStateSync()) {
      loadStateFromIDB().then((saved) => {
        if (saved) {
          setState(saved);
          setShowOnboarding(saved.profile?.onboardingComplete === false);
        }
      });
    }
  }, []);

  // Apply theme CSS vars
  useEffect(() => {
    applyTheme(state.theme);
  }, [state.theme]);

  // Persist offline automatically (debounced inside saveState)
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Flush any pending save before tab/app closes
  useEffect(() => {
    const flush = () => flushSaveState();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flush);
    };
  }, []);

  // Sync native Android notification permissions & exact alarms (debounced)
  useEffect(() => {
    checkNotificationPermissionAsync().then((perm) => setNotifPerm(perm));
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      const mutedToday = !!state.offDays?.[toDateKey()]?.muteNotifications;
      syncNativeTimeReminders(state.reminders, mutedToday);
    }, 800);
    return () => clearTimeout(id);
  }, [state.reminders, state.offDays]);

  // Reset scroll position when switching views
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [view]);

  // Online / offline indicator
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // Active stopwatch ticker (1s for lighter CPU on mobile)
  useEffect(() => {
    if (!state.activeTimer.running) return;
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [state.activeTimer.running]);

  const timerElapsedMs =
    state.activeTimer.elapsedMs +
    (state.activeTimer.running && state.activeTimer.startedAt ? nowTick - state.activeTimer.startedAt : 0);

  const notify = useCallback((title: string, message: string, kind: ToastItem['kind'] = 'info') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-3), { id, title, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const triggerDeviceNotification = useCallback(
    (title: string, body: string, reminderId?: string) => {
      notify(title, body, 'reminder');
      showSystemNotification({
        title,
        body,
        reminderId,
        playSound: true,
        requireInteraction: true,
      }).then((res) => {
        setLastNotifDetail(res.detail);
        if (res.status === 'native' || res.status === 'sw' || res.status === 'window') {
          setNotifPerm('granted');
        }
      });
    },
    [notify]
  );

  // Listen for actions tapped in the OS notification panel (Mark Done, Snooze 10m, tap to open)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg) return;
      if (msg.type === 'NAVIGATE' && msg.view) {
        setView(msg.view as ViewId);
      } else if (msg.type === 'REMINDER_ACTION') {
        if (msg.action === 'done' && msg.reminderId) {
          setState((prev) => ({
            ...prev,
            reminders: prev.reminders.map((r) =>
              r.id === msg.reminderId && r.repeat === 'once'
                ? { ...r, enabled: false, lastTriggeredAt: new Date().toISOString() }
                : r.id === msg.reminderId
                ? { ...r, lastTriggeredAt: new Date().toISOString() }
                : r
            ),
          }));
          notify('Marked done', msg.title || 'Reminder completed from notification panel.', 'success');
        } else if (msg.action === 'snooze') {
          const delay = Number(msg.delayMs) || 10 * 60 * 1000;
          notify('Snoozed 10 minutes', msg.title || 'Will remind you again shortly.', 'info');
          setTimeout(() => {
            showSystemNotification({
              title: msg.title || 'LifeUpGrade Reminder',
              body: `Snoozed alert · ${msg.body || ''}`,
              reminderId: msg.reminderId,
              playSound: true,
              requireInteraction: true,
            });
          }, delay);
        }
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSwMessage);
  }, [notify]);

  // Location Check-In handler (shared by Auto GPS & Offline Manual)
  const handleCheckIn = useCallback(
    (placeId: string | null, source: 'auto' | 'manual' | 'simulated' = 'manual') => {
      const nowIso = new Date().toISOString();
      const today = toDateKey();
      setState((prev) => {
        const place = placeId ? prev.places.find((p) => p.id === placeId) : null;
        const nextPlaceName = place ? place.name : 'Out of House';
        const isOut = !place;

        // Close last open trip
        const updatedTrips = prev.trips.map((t, i) =>
          i === prev.trips.length - 1 && !t.leftAt ? { ...t, leftAt: nowIso } : t
        );

        updatedTrips.push({
          id: uid('trip'),
          date: today,
          placeId: place?.id,
          placeName: nextPlaceName,
          status: isOut ? 'out_of_house' : 'in',
          arrivedAt: nowIso,
          source,
          confirmed: !isOut && Boolean(place?.isHome),
        });

        return {
          ...prev,
          currentPlaceId: place ? place.id : null,
          isOutOfHouse: isOut,
          trips: updatedTrips.slice(-120),
        };
      });

      const targetName = placeId
        ? state.places.find((p) => p.id === placeId)?.name ?? 'Place'
        : 'Out of House';
      notify(
        source === 'auto' ? `Auto-detected: ${targetName}` : `Checked in: ${targetName}`,
        placeId ? 'Arrival logged cleanly.' : 'Marked Out of House — confirm purpose tonight.',
        'success'
      );
    },
    [state.places, notify]
  );

  useGeofence({
    state,
    onArrive: (pid) => handleCheckIn(pid, 'auto'),
    onCoords: (lat, lng, accuracy) => setLastCoords({ lat, lng, accuracy }),
    onError: (msg) => notify('GPS notice', msg, 'warning'),
  });

  useReminders({
    state,
    onTrigger: (r, reason) => triggerDeviceNotification(`🔔 ${r.title}`, reason, r.id),
  });

  // Habit Actions
  const toggleHabitToday = (habitId: string) => {
    const today = toDateKey();
    setState((prev) => {
      let voteTargetId: string | undefined;
      let deltaVote = 0;
      const habits = prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        const done = !h.history[today];
        const history = { ...h.history };
        if (done) history[today] = true;
        else delete history[today];
        const nextStreak = done ? h.streak + 1 : Math.max(0, h.streak - 1);
        voteTargetId = h.identityId;
        deltaVote = done ? 1 : -1;
        return {
          ...h,
          history,
          streak: nextStreak,
          bestStreak: Math.max(h.bestStreak, nextStreak),
          lastCompletedDate: done ? today : h.lastCompletedDate,
        };
      });
      const identities = voteTargetId
        ? prev.identities.map((idg) =>
            idg.id === voteTargetId ? { ...idg, votes: Math.max(0, idg.votes + deltaVote) } : idg
          )
        : prev.identities;
      return { ...prev, habits, identities };
    });
  };

  const markBadHabitSlip = (habitId: string) => {
    const today = toDateKey();
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === habitId ? { ...h, streak: 0, history: { ...h.history, [today]: false } } : h
      ),
    }));
    notify('Never Miss Twice', 'Slip logged with compassion. Focus on the next right cue!', 'warning');
  };

  const setHabitScorecard = (habitId: string, scorecard: ScorecardRating) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === habitId ? { ...h, scorecard } : h)),
    }));
  };

  const setHabitTierToday = (habitId: string, tier: HabitTier) => {
    const today = toDateKey();
    setState((prev) => {
      const habits = prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        const wasDone = !!h.history[today] || (h.tierHistory?.[today] && h.tierHistory[today] !== 'none');
        const nextHistory = { ...h.history };
        const nextTierHistory = { ...(h.tierHistory ?? {}) };
        if (tier === 'none') {
          delete nextHistory[today];
          delete nextTierHistory[today];
        } else {
          nextHistory[today] = true;
          nextTierHistory[today] = tier;
        }
        const nowDone = tier !== 'none';
        const nextStreak =
          nowDone && !wasDone ? h.streak + 1 : !nowDone && wasDone ? Math.max(0, h.streak - 1) : h.streak;
        return {
          ...h,
          history: nextHistory,
          tierHistory: nextTierHistory,
          streak: nextStreak,
          bestStreak: Math.max(h.bestStreak, nextStreak),
          lastCompletedDate: nowDone ? today : h.lastCompletedDate,
        };
      });
      return { ...prev, habits };
    });
    if (tier === 'grace') {
      notify('Grace day activated', 'Protected your streak & Habit Strength for today.', 'info');
    } else if (tier === 'elite') {
      notify('Elite day! 🚀', 'Above-and-beyond effort boosts your Habit Strength.', 'success');
    } else if (tier === 'mini') {
      notify('Mini win logged', 'The 2-minute rule keeps momentum alive!', 'success');
    }
  };

  const adjustHabitNumericToday = (habitId: string, delta: number) => {
    const today = toDateKey();
    setState((prev) => {
      const habits = prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        const cur = h.numericLogs?.[today] ?? 0;
        const nextVal = Math.max(0, cur + delta);
        const target = h.targetAmount ?? 1;
        const tier: HabitTier =
          nextVal <= 0
            ? 'none'
            : nextVal >= target * 1.25
            ? 'elite'
            : nextVal >= target
            ? 'done'
            : 'mini';
        const nextHistory = { ...h.history };
        const nextTierHistory = { ...(h.tierHistory ?? {}) };
        if (tier === 'none') {
          delete nextHistory[today];
          delete nextTierHistory[today];
        } else {
          nextHistory[today] = true;
          nextTierHistory[today] = tier;
        }
        return {
          ...h,
          numericLogs: { ...(h.numericLogs ?? {}), [today]: nextVal },
          history: nextHistory,
          tierHistory: nextTierHistory,
        };
      });
      return { ...prev, habits };
    });
  };

  const toggleSurvivalMode = () => {
    setState((prev) => {
      const next = !prev.profile.survivalMode;
      notify(
        next ? 'Survival Mode ON' : 'Full Routine Restored',
        next ? 'Showing core 2-min habits for a gentle low-energy day.' : 'All habits are visible again.',
        'info'
      );
      return { ...prev, profile: { ...prev.profile, survivalMode: next } };
    });
  };

  // Timeline Actions
  const addTimelineBlock = (block: TimelineBlock) => {
    setState((prev) => ({ ...prev, timelineBlocks: [...(prev.timelineBlocks ?? []), block] }));
    notify('Time block added', block.title, 'success');
  };

  const toggleTimelineBlock = (id: string) => {
    setState((prev) => ({
      ...prev,
      timelineBlocks: (prev.timelineBlocks ?? []).map((b) =>
        b.id === id ? { ...b, done: !b.done } : b
      ),
    }));
  };

  const deleteTimelineBlock = (id: string) => {
    setState((prev) => ({
      ...prev,
      timelineBlocks: (prev.timelineBlocks ?? []).filter((b) => b.id !== id),
    }));
  };

  const autoPlanTimelineDay = (dateKey: string) => {
    setState((prev) => {
      const existing = (prev.timelineBlocks ?? []).filter((b) => b.date === dateKey);
      const existingTitles = new Set(existing.map((b) => b.title.toLowerCase()));
      let cursor = 450; // 7:30 AM default
      const generated: TimelineBlock[] = [];

      const unscheduledHabits = prev.habits.filter(
        (h) => h.active && h.kind === 'build' && !h.history[dateKey] && !existingTitles.has(h.title.toLowerCase())
      );
      for (const h of unscheduledHabits.slice(0, 4)) {
        const dur = Math.max(15, h.targetMinutes ?? 20);
        const start = h.routineBlock === 'evening' ? 1230 : h.routineBlock === 'afternoon' ? 840 : cursor;
        generated.push({
          id: uid('tb'),
          date: dateKey,
          startMinutes: start,
          durationMinutes: dur,
          title: h.title,
          categoryId: h.categoryId,
          scorecard: h.scorecard,
          done: false,
          linkedHabitId: h.id,
        });
        if (h.routineBlock !== 'evening' && h.routineBlock !== 'afternoon') cursor += dur + 15;
      }

      const openTasks = prev.tasks.filter(
        (t) => t.date === dateKey && !t.done && !existingTitles.has(t.title.toLowerCase())
      );
      let taskCursor = 600; // 10:00 AM
      for (const t of openTasks.slice(0, 3)) {
        generated.push({
          id: uid('tb'),
          date: dateKey,
          startMinutes: taskCursor,
          durationMinutes: Math.max(15, t.estimatedMinutes || 30),
          title: t.title,
          categoryId: t.categoryId,
          scorecard: t.scorecard,
          done: false,
          linkedTaskId: t.id,
        });
        taskCursor += Math.max(30, t.estimatedMinutes || 30) + 20;
      }

      return { ...prev, timelineBlocks: [...(prev.timelineBlocks ?? []), ...generated] };
    });
    notify('Day auto-planned', 'Added open habits & tasks to your visual timeline.', 'success');
  };

  const startFocusFromBlock = (block: TimelineBlock) => {
    setState((prev) => ({
      ...prev,
      activeTimer: {
        running: true,
        label: block.title,
        categoryId: block.categoryId,
        scorecard: block.scorecard,
        startedAt: Date.now(),
        elapsedMs: 0,
      },
    }));
    setView('dashboard');
    notify('Focus Timer started', block.title, 'success');
  };

  const addHabit = (habit: Habit) => {
    setState((prev) => ({ ...prev, habits: [habit, ...prev.habits] }));
    notify('Habit created', `Added "${habit.title}"`, 'success');
  };

  const deleteHabit = (habitId: string) => {
    setState((prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== habitId) }));
  };

  // Task Actions
  const toggleTask = (taskId: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
    }));
  };

  const addQuickTask = (title: string, scorecard: ScorecardRating = '+') => {
    const t: TaskItem = {
      id: uid('task'),
      title,
      done: false,
      date: toDateKey(),
      priority: 'medium',
      scorecard,
      categoryId: state.categories[0]?.id ?? 'career',
      estimatedMinutes: 20,
      routineBlock: 'anytime',
    };
    setState((prev) => ({ ...prev, tasks: [t, ...prev.tasks] }));
  };

  const addTaskObj = (task: TaskItem) => {
    setState((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
    notify('Task added', task.title, 'success');
  };

  const deleteTask = (taskId: string) => {
    setState((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== taskId) }));
  };

  const setTaskScorecard = (taskId: string, scorecard: ScorecardRating) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, scorecard } : t)),
    }));
  };

  // Timer Actions
  const startTimer = () => {
    setState((prev) => ({
      ...prev,
      activeTimer: { ...prev.activeTimer, running: true, startedAt: Date.now() },
    }));
  };

  const pauseTimer = () => {
    setState((prev) => {
      const added = prev.activeTimer.startedAt ? Date.now() - prev.activeTimer.startedAt : 0;
      return {
        ...prev,
        activeTimer: {
          ...prev.activeTimer,
          running: false,
          startedAt: null,
          elapsedMs: prev.activeTimer.elapsedMs + added,
        },
      };
    });
  };

  const stopAndLogTimer = () => {
    const mins = Math.max(1, Math.round(timerElapsedMs / 60000));
    const log: TimeLog = {
      id: uid('tl'),
      date: toDateKey(),
      categoryId: state.activeTimer.categoryId,
      label: state.activeTimer.label || 'Focus Session',
      minutes: mins,
      scorecard: state.activeTimer.scorecard,
      source: 'timer',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      timeLogs: [log, ...prev.timeLogs],
      activeTimer: { ...prev.activeTimer, running: false, startedAt: null, elapsedMs: 0 },
    }));
    notify('Time logged!', `Saved ${mins} min for "${log.label}".`, 'success');
  };

  const updateTimerMeta = (patch: Partial<AppState['activeTimer']>) => {
    setState((prev) => ({ ...prev, activeTimer: { ...prev.activeTimer, ...patch } }));
  };

  // Trips & Places
  const confirmTrip = (tripId: string, purpose: string, categoryId: string) => {
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) =>
        t.id === tripId ? { ...t, confirmed: true, purpose, categoryId } : t
      ),
    }));
    notify('Trip confirmed', purpose, 'success');
  };

  const deleteTrip = (tripId: string) => {
    setState((prev) => ({ ...prev, trips: prev.trips.filter((t) => t.id !== tripId) }));
    notify('Trip removed', 'Removed entry from trip history.', 'info');
  };

  const clearTrips = () => {
    setState((prev) => ({ ...prev, trips: [] }));
    notify('Trip history cleared', 'All trip history entries removed.', 'info');
  };

  const addPlace = (place: SavedPlace) => {
    setState((prev) => ({
      ...prev,
      places: [
        ...(place.isHome ? prev.places.map((p) => ({ ...p, isHome: false })) : prev.places),
        place,
      ],
    }));
    notify('Place saved', `${place.name} (${place.radiusMeters}m geofence)`, 'success');
  };

  const updatePlace = (placeId: string, patch: Partial<SavedPlace>) => {
    setState((prev) => ({
      ...prev,
      places: prev.places.map((p) => {
        if (p.id === placeId) return { ...p, ...patch };
        if (patch.isHome) return { ...p, isHome: false };
        return p;
      }),
    }));
    notify('Place updated', patch.isHome ? 'Updated Home Base location.' : 'Updated GPS coordinates.', 'success');
  };

  const updatePlaceRadius = (placeId: string, radiusMeters: number) => {
    setState((prev) => ({
      ...prev,
      places: prev.places.map((p) => (p.id === placeId ? { ...p, radiusMeters } : p)),
    }));
  };

  const deletePlace = (placeId: string) => {
    setState((prev) => ({
      ...prev,
      places: prev.places.filter((p) => p.id !== placeId),
      currentPlaceId: prev.currentPlaceId === placeId ? null : prev.currentPlaceId,
    }));
    notify('Place removed', 'Deleted saved location.', 'info');
  };

  // Reminders
  const addReminder = (r: SmartReminder) => {
    setState((prev) => ({ ...prev, reminders: [r, ...prev.reminders] }));
    notify('Reminder saved', r.title, 'success');
  };

  const toggleReminder = (id: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
    }));
  };

  const deleteReminder = (id: string) => {
    setState((prev) => ({ ...prev, reminders: prev.reminders.filter((r) => r.id !== id) }));
  };

  const requestNotifications = async () => {
    const perm = await requestSystemNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'unsupported') {
      notify('Unavailable', 'OS notification panel is not available in this browser — in-app banners stay active.', 'warning');
      return;
    }
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, notificationsEnabled: perm === 'granted' },
    }));
    if (perm === 'granted') {
      await showSystemNotification({
        title: 'LifeUpGrade Alerts Active 🎉',
        body: 'Your reminders will now appear right in your notification panel with Mark Done & Snooze.',
        tag: 'lifeupgrade-welcome',
        requireInteraction: false,
      });
      notify('Notification panel enabled', 'Sent a confirmation alert to your device panel.', 'success');
    } else if (perm === 'denied') {
      notify('Blocked in browser', 'Allow notifications for this site in your browser settings to show panel alerts.', 'warning');
    } else {
      notify('Not enabled yet', 'Click Allow when prompted so reminders appear in your notification panel.', 'info');
    }
  };

  // Wrap-Up AI Confirm / Deny
  const saveWrapUp = (wrap: DayWrapUp) => {
    setState((prev) => ({ ...prev, wrapUps: { ...prev.wrapUps, [wrap.date]: wrap } }));
    notify('Day wrap-up saved', 'Review AI suggestions to confirm or deny.', 'info');
  };

  const applyProposed = (dateKey: string, changeId: string) => {
    setState((prev) => {
      const wrap = prev.wrapUps[dateKey];
      if (!wrap) return prev;
      const change = wrap.proposedChanges.find((c) => c.id === changeId);
      if (!change || change.status !== 'pending') return prev;

      let nextHabits = prev.habits;
      let nextTasks = prev.tasks;
      let nextTimeLogs = prev.timeLogs;
      let nextTrips = prev.trips;

      if (change.type === 'habit_complete' && change.payload.habitId) {
        nextHabits = prev.habits.map((h) => {
          if (h.id !== change.payload.habitId || h.history[dateKey]) return h;
          const ns = h.streak + 1;
          return {
            ...h,
            history: { ...h.history, [dateKey]: true },
            streak: ns,
            bestStreak: Math.max(h.bestStreak, ns),
          };
        });
      } else if (change.type === 'habit_slip' && change.payload.habitId) {
        nextHabits = prev.habits.map((h) =>
          h.id === change.payload.habitId
            ? { ...h, streak: 0, history: { ...h.history, [dateKey]: false } }
            : h
        );
      } else if (change.type === 'task_done' && change.payload.taskId) {
        nextTasks = prev.tasks.map((t) =>
          t.id === change.payload.taskId ? { ...t, done: true } : t
        );
      } else if (change.type === 'task_add' && change.payload.label) {
        nextTasks = [
          {
            id: uid('task'),
            title: change.payload.label,
            done: false,
            date: dateKey,
            priority: 'medium',
            scorecard: change.payload.scorecard ?? '+',
            categoryId: change.payload.categoryId ?? prev.categories[0]?.id ?? 'career',
            estimatedMinutes: change.payload.minutes ?? 30,
            routineBlock: 'anytime',
          },
          ...prev.tasks,
        ];
      } else if (change.type === 'time_log' && change.payload.minutes) {
        nextTimeLogs = [
          {
            id: uid('tl'),
            date: dateKey,
            categoryId: change.payload.categoryId ?? prev.categories[0]?.id ?? 'career',
            label: change.payload.label ?? 'Logged from wrap-up',
            minutes: change.payload.minutes,
            scorecard: change.payload.scorecard ?? '+',
            source: 'wrapup',
            createdAt: new Date().toISOString(),
          },
          ...prev.timeLogs,
        ];
      } else if (change.type === 'trip_confirm' && change.payload.tripId) {
        nextTrips = prev.trips.map((t) =>
          t.id === change.payload.tripId
            ? {
                ...t,
                confirmed: true,
                purpose: change.payload.purpose,
                categoryId: change.payload.categoryId,
              }
            : t
        );
      }

      return {
        ...prev,
        habits: nextHabits,
        tasks: nextTasks,
        timeLogs: nextTimeLogs,
        trips: nextTrips,
        wrapUps: {
          ...prev.wrapUps,
          [dateKey]: {
            ...wrap,
            proposedChanges: wrap.proposedChanges.map((c) =>
              c.id === changeId ? { ...c, status: 'confirmed' } : c
            ),
          },
        },
      };
    });
    notify('Confirmed', 'Added update to your tracker.', 'success');
  };

  const denyProposed = (dateKey: string, changeId: string) => {
    setState((prev) => {
      const wrap = prev.wrapUps[dateKey];
      if (!wrap) return prev;
      return {
        ...prev,
        wrapUps: {
          ...prev.wrapUps,
          [dateKey]: {
            ...wrap,
            proposedChanges: wrap.proposedChanges.map((c) =>
              c.id === changeId ? { ...c, status: 'denied' } : c
            ),
          },
        },
      };
    });
  };

  const handleTilesChange = (tiles: TileLayoutItem[]) => {
    setState((prev) => ({ ...prev, tiles }));
  };

  const saveOffDay = (entry: OffDayEntry) => {
    setState((prev) => ({
      ...prev,
      offDays: { ...(prev.offDays ?? {}), [entry.date]: entry },
    }));
    const meta = OFF_DAY_REASONS.find((r) => r.id === entry.reason);
    notify(
      `${meta?.emoji ?? '🌿'} Rest / Off Day saved`,
      `${entry.date} · Streaks paused${entry.muteNotifications ? ' & notifications muted' : ''}.`,
      'info'
    );
  };

  const removeOffDay = (dateKey: string) => {
    setState((prev) => {
      const next = { ...(prev.offDays ?? {}) };
      delete next[dateKey];
      return { ...prev, offDays: next };
    });
    notify('Back to normal routine', `Removed Rest Day for ${dateKey}.`, 'info');
  };

  const toggleOffDayMuteToday = () => {
    const todayKey = toDateKey();
    setState((prev) => {
      const cur = prev.offDays?.[todayKey];
      if (!cur) return prev;
      return {
        ...prev,
        offDays: {
          ...prev.offDays,
          [todayKey]: { ...cur, muteNotifications: !cur.muteNotifications },
        },
      };
    });
  };

  const todayOffDay = state.offDays?.[toDateKey()];

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  const unconfirmedCount = state.trips.filter((t) => !t.confirmed).length;

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-56 lg:w-60 shrink-0 glass-bar border-r sticky top-0 h-screen p-4 justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-1">
            <img src="/icon.svg" alt="LifeUpGrade" className="w-9 h-9 rounded-xl shadow-sm" />
            <div>
              <div className="font-extrabold text-base leading-none text-text tracking-tight">
                LifeUpGrade
              </div>
              <div className="text-[10px] text-muted font-medium mt-0.5">1% Better → 37× / yr</div>
            </div>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    active
                      ? 'bg-accent text-[var(--accent-text)] shadow-sm'
                      : 'text-muted hover:text-text hover:bg-surface-2'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.id === 'locations' && unconfirmedCount > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                        active ? 'bg-white/25 text-white' : 'bg-accent-soft text-accent'
                      }`}
                    >
                      {unconfirmedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 rounded-2xl bg-surface-2/80 border border-border/70 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold text-text">
              {isOnline ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-pos" /> Online
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-accent-2" /> Offline Ready
                </>
              )}
            </span>
            <span className="text-muted text-[10px]">Local DB</span>
          </div>
          <p className="text-[10px] text-muted leading-snug">
            All data lives on your device and works offline on PC &amp; mobile.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 glass-bar border-b px-4 md:px-6 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/icon.svg" alt="" className="w-7 h-7 rounded-lg md:hidden shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-text truncate">
                {greeting}, {state.profile.name}
              </div>
              <div className="text-[11px] text-muted truncate">
                {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
                {!isOnline && ' · Offline Mode'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {state.activeTimer.running && (
              <button
                type="button"
                onClick={() => setView('dashboard')}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-accent-soft text-accent text-xs font-mono font-bold"
              >
                <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                {formatStopwatch(timerElapsedMs)}
              </button>
            )}

            {view === 'dashboard' && (
              <>
                <button
                  type="button"
                  onClick={() => setShowTileGallery(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-border text-xs font-semibold hover:border-accent"
                  title="Add or hide tiles"
                >
                  <PlusSquare className="w-3.5 h-3.5 text-accent" />
                  <span className="hidden sm:inline">Tiles</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditTiles((e) => !e)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    editTiles
                      ? 'bg-accent text-[var(--accent-text)] border-accent'
                      : 'bg-surface border-border text-text hover:border-accent'
                  }`}
                  title="Arrange & resize tiles"
                >
                  <Move className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{editTiles ? 'Done' : 'Arrange'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowOffDayModal(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                todayOffDay
                  ? 'bg-sky-500/20 text-sky-400 border-sky-400/40'
                  : 'bg-surface border-border text-muted hover:text-text hover:border-accent'
              }`}
              title="Take a Rest / Off Day (wedding, sick, travel, recharge)"
            >
              <CalendarOff className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">{todayOffDay ? 'Rest Day ON' : 'Rest Day'}</span>
            </button>

            <button
              type="button"
              onClick={toggleSurvivalMode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                state.profile.survivalMode
                  ? 'bg-accent-2 text-white border-accent-2'
                  : 'bg-surface border-border text-muted hover:text-text hover:border-accent'
              }`}
              title="Toggle Low-Energy / Survival Mode"
            >
              <BatteryLow className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">{state.profile.survivalMode ? 'Survival' : 'Energy OK'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowThemePicker(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-border text-xs font-semibold hover:border-accent"
              title="Change theme"
            >
              <Palette className="w-3.5 h-3.5 text-accent" />
              <span className="hidden sm:inline">Theme</span>
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 md:p-6 max-w-[1440px] w-full mx-auto pb-24 md:pb-10">
          {todayOffDay && (
            <div className="mb-4 px-4 py-3 rounded-2xl bg-sky-500/12 border border-sky-400/35 flex flex-wrap items-center justify-between gap-3 text-xs animate-in">
              <div className="min-w-0">
                <div className="font-bold text-text flex items-center gap-1.5">
                  <span>{OFF_DAY_REASONS.find((r) => r.id === todayOffDay.reason)?.emoji ?? '🌿'}</span>
                  <span>
                    Off / Rest Day — {OFF_DAY_REASONS.find((r) => r.id === todayOffDay.reason)?.label ?? 'Rest'}
                  </span>
                </div>
                <p className="text-[11px] text-muted mt-0.5">
                  {todayOffDay.note ? `${todayOffDay.note} · ` : ''}
                  Streaks &amp; Habit Strength are safely protected today. Do only what you feel like doing.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleOffDayMuteToday}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold ${
                    todayOffDay.muteNotifications
                      ? 'bg-sky-500/20 text-sky-400 border-sky-400/40'
                      : 'bg-surface border-border text-muted'
                  }`}
                >
                  {todayOffDay.muteNotifications ? (
                    <>
                      <BellOff className="w-3.5 h-3.5" /> Alerts Muted
                    </>
                  ) : (
                    <>
                      <Bell className="w-3.5 h-3.5" /> Alerts On
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => removeOffDay(toDateKey())}
                  className="px-2.5 py-1.5 rounded-xl bg-surface border border-border text-[11px] font-semibold text-text hover:border-accent"
                >
                  End Rest Day
                </button>
              </div>
            </div>
          )}

          {view === 'dashboard' && (
            <div className="space-y-4">
              {editTiles && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-accent-soft border border-accent/30 text-xs text-accent font-medium">
                  <span>
                    <strong>Layout Mode:</strong>{' '}
                    <span className="hidden lg:inline">
                      Drag tile headers to move · Drag bottom-right corner to resize · Zero overlap &amp; auto-compact enabled!
                    </span>
                    <span className="lg:hidden">
                      Use ↑ / ↓ arrows to reorder tiles or hide any tile you don’t need.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditTiles(false)}
                    className="px-3 py-1 rounded-xl bg-accent text-[var(--accent-text)] font-bold"
                  >
                    Save Layout
                  </button>
                </div>
              )}

              <TileGrid
                tiles={state.tiles}
                editMode={editTiles}
                onChangeTiles={handleTilesChange}
                renderTile={(id, size) => (
                  <DashboardTileContent
                    id={id}
                    state={state}
                    size={size}
                    timerElapsedMs={timerElapsedMs}
                    actions={{
                      toggleHabitToday,
                      markBadHabitSlip,
                      setHabitScorecard,
                      toggleTask,
                      addTask: addQuickTask,
                      setTaskScorecard,
                      startTimer,
                      pauseTimer,
                      stopAndLogTimer,
                      updateTimerMeta,
                      manualCheckIn: handleCheckIn,
                      toggleReminder,
                      saveDailyNote: (dk, note) =>
                        setState((prev) => ({
                          ...prev,
                          dailyNotes: { ...prev.dailyNotes, [dk]: note },
                        })),
                      navigate: setView,
                    }}
                  />
                )}
              />
            </div>
          )}

          {view === 'timeline' && (
            <TimelineView
              state={state}
              onAddBlock={addTimelineBlock}
              onToggleBlock={toggleTimelineBlock}
              onDeleteBlock={deleteTimelineBlock}
              onAutoPlan={autoPlanTimelineDay}
              onStartFocusFromBlock={startFocusFromBlock}
            />
          )}

          {view === 'habits' && (
            <HabitsView
              state={state}
              onToggleToday={toggleHabitToday}
              onSetTierToday={setHabitTierToday}
              onAdjustNumericToday={adjustHabitNumericToday}
              onToggleSurvivalMode={toggleSurvivalMode}
              onMarkSlip={markBadHabitSlip}
              onSetScorecard={setHabitScorecard}
              onAddHabit={addHabit}
              onDeleteHabit={deleteHabit}
            />
          )}

          {view === 'tasks' && (
            <TasksView
              state={state}
              onToggleTask={toggleTask}
              onAddTask={addTaskObj}
              onDeleteTask={deleteTask}
              onSetTaskScorecard={setTaskScorecard}
              onAddIdentity={(goal: IdentityGoal) =>
                setState((prev) => ({ ...prev, identities: [...prev.identities, goal] }))
              }
              onVoteIdentity={(id, delta) =>
                setState((prev) => ({
                  ...prev,
                  identities: prev.identities.map((g) =>
                    g.id === id ? { ...g, votes: Math.max(0, g.votes + delta) } : g
                  ),
                }))
              }
              onDeleteIdentity={(id) => {
                setState((prev) => ({ ...prev, identities: prev.identities.filter((g) => g.id !== id) }));
                notify('Identity removed', 'Deleted identity goal.', 'info');
              }}
            />
          )}

          {view === 'locations' && (
            <LocationsView
              state={state}
              lastCoords={lastCoords}
              onToggleAuto={(enabled) =>
                setState((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, locationAutoEnabled: enabled },
                }))
              }
              onManualCheckIn={handleCheckIn}
              onAddPlace={addPlace}
              onUpdatePlace={updatePlace}
              onUpdatePlaceRadius={updatePlaceRadius}
              onDeletePlace={deletePlace}
              onConfirmTrip={confirmTrip}
              onDeleteTrip={deleteTrip}
              onClearTrips={clearTrips}
            />
          )}

          {view === 'reminders' && (
            <RemindersView
              state={state}
              notificationPermission={notifPerm}
              lastDeliveryDetail={lastNotifDetail}
              onAddReminder={addReminder}
              onToggleReminder={toggleReminder}
              onDeleteReminder={deleteReminder}
              onTestReminder={(r) =>
                triggerDeviceNotification(`🔔 ${r.title}`, r.note || 'Test reminder in your notification panel!', r.id)
              }
              onRequestNotifications={requestNotifications}
            />
          )}

          {view === 'wrapup' && (
            <WrapUpView
              state={state}
              onSaveWrapUp={saveWrapUp}
              onDeleteWrapUp={(dk) => {
                setState((prev) => {
                  const next = { ...prev.wrapUps };
                  delete next[dk];
                  return { ...prev, wrapUps: next };
                });
                notify('Wrap-Up removed', `Deleted entry for ${dk}.`, 'info');
              }}
              onApplyProposed={applyProposed}
              onDenyProposed={denyProposed}
              onConfirmTrip={confirmTrip}
              onDeleteTrip={deleteTrip}
            />
          )}

          {view === 'analytics' && (
            <AnalyticsView
              state={state}
              onAddTimeLog={(log) => {
                setState((prev) => ({ ...prev, timeLogs: [log, ...prev.timeLogs] }));
                notify('Time logged', `${log.minutes} min → ${log.label}`, 'success');
              }}
              onDeleteTimeLog={(id) => {
                setState((prev) => ({ ...prev, timeLogs: prev.timeLogs.filter((l) => l.id !== id) }));
                notify('Time log removed', 'Deleted activity log.', 'info');
              }}
            />
          )}

          {view === 'settings' && (
            <SettingsView
              state={state}
              onSelectTheme={(id: ThemeId) => setState((prev) => ({ ...prev, theme: id }))}
              onUpdateProfile={(patch: Partial<UserProfile>) =>
                setState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }))
              }
              onImportState={(next) => setState(next)}
              onResetFresh={async () => {
                await clearAllStoredData();
                setState(createCleanState());
                setView('dashboard');
                setShowOnboarding(true);
                notify('Fresh start ready', 'All old data cleared. Let’s personalize your app!', 'success');
              }}
              onLoadDemo={() => {
                const demo = createSeedState();
                demo.profile.onboardingComplete = true;
                setState(demo);
                setView('dashboard');
                setShowOnboarding(false);
                notify('Demo data loaded', 'Explore sample habits, charts, and wrap-ups.', 'info');
              }}
              onOpenOnboarding={() => setShowOnboarding(true)}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 glass-bar border-t px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl min-w-[44px] ${
                active ? 'text-accent font-bold' : 'text-muted'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[9px] leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <TileGalleryModal
        open={showTileGallery}
        tiles={state.tiles}
        onClose={() => setShowTileGallery(false)}
        onChangeTiles={handleTilesChange}
      />
      <ThemePickerModal
        open={showThemePicker}
        theme={state.theme}
        onSelect={(id) => setState((prev) => ({ ...prev, theme: id }))}
        onClose={() => setShowThemePicker(false)}
      />
      <OffDayModal
        open={showOffDayModal}
        offDays={state.offDays ?? {}}
        onClose={() => setShowOffDayModal(false)}
        onSaveOffDay={saveOffDay}
        onRemoveOffDay={removeOffDay}
      />
      <OnboardingWizard
        key={showOnboarding ? 'open' : 'closed'}
        open={showOnboarding}
        initialProfile={state.profile}
        onClose={state.profile.onboardingComplete ? () => setShowOnboarding(false) : undefined}
        onComplete={(nextState) => {
          setState(nextState);
          setView('dashboard');
          setShowOnboarding(false);
          notify('Welcome to LifeUpGrade! ✨', `Personalized for ${nextState.profile.name}.`, 'success');
        }}
        onLoadDemo={() => {
          const demo = createSeedState();
          demo.profile.onboardingComplete = true;
          setState(demo);
          setView('dashboard');
          setShowOnboarding(false);
          notify('Sample workspace loaded', 'You can reset anytime in Settings.', 'info');
        }}
      />

      {/* Toast Stack */}
      <div className="fixed bottom-16 md:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto tile-card p-3.5 flex items-start justify-between gap-2 animate-in border-accent/40"
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-text">{t.title}</div>
              <div className="text-[11px] text-muted">{t.message}</div>
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="text-muted hover:text-text"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
