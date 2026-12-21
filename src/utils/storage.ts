import type { AppState } from '../types';

const LS_KEY = 'lifeupgrade_state_v1';
const DB_NAME = 'lifeupgrade_db';
const STORE_NAME = 'kv';
const DB_KEY = 'app_state';

function migrateState(raw: AppState): AppState {
  return {
    ...raw,
    profile: {
      ...raw.profile,
      survivalMode: raw.profile?.survivalMode ?? false,
      monthlyGraceBudget: raw.profile?.monthlyGraceBudget ?? 3,
    },
    habits: (raw.habits ?? []).map((h) => ({
      ...h,
      targetPerWeek: h.targetPerWeek ?? 7,
      tierHistory: h.tierHistory ?? {},
      numericLogs: h.numericLogs ?? {},
      coreHabit: h.coreHabit ?? false,
    })),
    timelineBlocks: Array.isArray(raw.timelineBlocks) ? raw.timelineBlocks : [],
    offDays: raw.offDays && typeof raw.offDays === 'object' ? raw.offDays : {},
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB unavailable'));
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function loadStateSync(): AppState | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    return migrateState(JSON.parse(raw) as AppState);
  } catch {
    return null;
  }
}

export async function loadStateFromIDB(): Promise<AppState | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(DB_KEY);
      req.onsuccess = () => resolve(req.result ? migrateState(req.result as AppState) : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    // quota fallback — IndexedDB handles larger payloads
  }
  openDB()
    .then((db) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(state, DB_KEY);
    })
    .catch(() => {});
}

export function exportStateJSON(state: AppState): string {
  return JSON.stringify(
    {
      app: 'LifeUpGrade',
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}

export function parseImportedJSON(raw: string): AppState | null {
  try {
    const parsed = JSON.parse(raw);
    const data = parsed?.data ?? parsed;
    if (!data || !Array.isArray(data.habits) || !Array.isArray(data.tiles)) {
      return null;
    }
    return migrateState(data as AppState);
  } catch {
    return null;
  }
}

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

function toCSV(headers: string[], rows: unknown[][]): string {
  return [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
}

export function exportHabitsCSV(state: AppState): string {
  const rows: unknown[][] = [];
  for (const h of state.habits) {
    const dates = new Set([
      ...Object.keys(h.history ?? {}),
      ...Object.keys(h.tierHistory ?? {}),
      ...Object.keys(h.numericLogs ?? {}),
    ]);
    if (dates.size === 0) {
      rows.push([h.title, h.kind, h.scorecard, h.streak, '', 'none', '', '']);
    } else {
      for (const dk of [...dates].sort()) {
        const tier = h.tierHistory?.[dk] ?? (h.history[dk] ? 'done' : h.history[dk] === false ? 'slip' : 'none');
        const amt = h.numericLogs?.[dk] ?? '';
        rows.push([h.title, h.kind, h.scorecard, h.streak, dk, tier, amt, h.unit ?? '']);
      }
    }
  }
  return toCSV(['Habit', 'Kind', 'Scorecard', 'CurrentStreak', 'Date', 'Status/Tier', 'Amount', 'Unit'], rows);
}

export function exportTimeLogsCSV(state: AppState): string {
  const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c.name]));
  const rows = state.timeLogs.map((l) => [
    l.date,
    catMap[l.categoryId] ?? l.categoryId,
    l.label,
    l.minutes,
    l.scorecard,
    l.source,
    l.createdAt,
  ]);
  return toCSV(['Date', 'Category', 'Activity', 'Minutes', 'Scorecard', 'Source', 'LoggedAt'], rows);
}

export function exportTasksCSV(state: AppState): string {
  const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c.name]));
  const rows = state.tasks.map((t) => [
    t.date,
    t.title,
    t.done ? 'Done' : 'Open',
    t.priority,
    t.scorecard,
    catMap[t.categoryId] ?? t.categoryId,
    t.routineBlock,
    t.estimatedMinutes,
  ]);
  return toCSV(['Date', 'Task', 'Status', 'Priority', 'Scorecard', 'Category', 'RoutineBlock', 'EstimatedMinutes'], rows);
}

export function exportWrapUpsCSV(state: AppState): string {
  const rows = Object.values(state.wrapUps)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((w) => [w.date, w.mood, w.energy, w.onePercentWin, w.tomorrowTopFocus, w.rawNote, w.aiSummary]);
  return toCSV(['Date', 'Mood(1-5)', 'Energy(1-5)', 'OnePercentWin', 'TomorrowTopFocus', 'Note', 'AISummary'], rows);
}
