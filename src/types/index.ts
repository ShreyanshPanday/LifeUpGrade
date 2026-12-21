export type ScorecardRating = '+' | '-' | '=';

export type ThemeId =
  | 'soft'
  | 'light'
  | 'dark'
  | 'aesthetic'
  | 'matcha'
  | 'ocean'
  | 'sunset'
  | 'midnight';

export type ViewId =
  | 'dashboard'
  | 'timeline'
  | 'habits'
  | 'tasks'
  | 'locations'
  | 'reminders'
  | 'wrapup'
  | 'analytics'
  | 'settings';

export type HabitTier = 'none' | 'mini' | 'done' | 'elite' | 'grace';

export interface TimelineBlock {
  id: string;
  date: string; // YYYY-MM-DD
  startMinutes: number; // minutes from midnight (e.g. 480 = 08:00)
  durationMinutes: number;
  title: string;
  categoryId: string;
  scorecard: ScorecardRating;
  done: boolean;
  linkedHabitId?: string;
  linkedTaskId?: string;
}

export type TimeHorizon = 'daily' | 'weekly' | 'monthly' | 'yearly' | '5year' | 'decade';

export type HabitKind = 'build' | 'break';

export type RoutineBlock = 'morning' | 'afternoon' | 'evening' | 'anytime';

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface IdentityGoal {
  id: string;
  statement: string; // e.g., "I am a consistent reader"
  categoryId: string;
  targetVotes: number;
  votes: number;
}

export interface Habit {
  id: string;
  title: string;
  kind: HabitKind; // build (+) or break (-)
  scorecard: ScorecardRating; // '+' | '-' | '='
  categoryId: string;
  identityId?: string;
  routineBlock: RoutineBlock;
  // 4 Laws of Behavior Change
  cue: string; // Make it obvious (time/location/after X)
  craving: string; // Make it attractive / reward
  twoMinRule: string; // Make it easy (2-minute starter)
  replacementHabit?: string; // For bad habits
  targetMinutes?: number;
  // Partial / tiered / forgiving habit features
  targetPerWeek?: number; // e.g., 5 or 7
  unit?: string; // e.g., 'pages', 'ml', 'min'
  targetAmount?: number; // numeric target
  numericLogs?: Record<string, number>; // YYYY-MM-DD -> amount logged
  tierHistory?: Record<string, HabitTier>; // YYYY-MM-DD -> mini/done/elite/grace
  coreHabit?: boolean; // kept visible during Low-Energy / Survival Mode
  graceDaysUsed?: number;
  streak: number;
  bestStreak: number;
  lastCompletedDate?: string; // YYYY-MM-DD
  history: Record<string, boolean>; // YYYY-MM-DD -> true if done (build) or avoided (break)
  createdAt: string;
  active: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  done: boolean;
  date: string; // YYYY-MM-DD
  priority: 'low' | 'medium' | 'high';
  scorecard: ScorecardRating;
  categoryId: string;
  estimatedMinutes: number;
  routineBlock: RoutineBlock;
  notes?: string;
}

export interface TimeLog {
  id: string;
  date: string; // YYYY-MM-DD
  categoryId: string;
  label: string;
  minutes: number;
  scorecard: ScorecardRating;
  source: 'timer' | 'manual' | 'wrapup' | 'location';
  createdAt: string;
}

export interface SavedPlace {
  id: string;
  name: string;
  kind: 'home' | 'work' | 'school' | 'college' | 'gym' | 'library' | 'other';
  lat: number;
  lng: number;
  radiusMeters: number; // typically 100 or 200
  color: string;
  autoTrackCategoryId?: string;
  isHome?: boolean;
}

export interface TripLog {
  id: string;
  date: string; // YYYY-MM-DD
  placeId?: string; // undefined when "Out of House"
  placeName: string;
  status: 'in' | 'out_of_house';
  arrivedAt: string; // ISO
  leftAt?: string; // ISO
  source: 'auto' | 'manual' | 'simulated';
  confirmed: boolean;
  purpose?: string; // user confirms at night what they left the house for
  categoryId?: string;
}

export type ReminderMode = 'time' | 'location' | 'both';

export type ReminderRepeat = 'once' | 'daily' | 'weekdays' | 'weekly';

export interface SmartReminder {
  id: string;
  title: string;
  note?: string;
  mode: ReminderMode;
  date?: string; // YYYY-MM-DD for 'once'
  time?: string; // HH:mm
  timeWindowMinutes?: number; // window around time for 'both' mode
  repeat: ReminderRepeat;
  placeId?: string;
  placeTrigger?: 'enter' | 'exit';
  radiusMeters: number; // default 200
  enabled: boolean;
  lastTriggeredAt?: string;
  scorecard: ScorecardRating;
}

export interface ProposedChange {
  id: string;
  type: 'habit_complete' | 'habit_slip' | 'task_add' | 'task_done' | 'time_log' | 'trip_confirm' | 'scorecard_note';
  title: string;
  detail: string;
  confidence: number; // 0-1
  status: 'pending' | 'confirmed' | 'denied';
  payload: {
    habitId?: string;
    taskId?: string;
    categoryId?: string;
    minutes?: number;
    label?: string;
    scorecard?: ScorecardRating;
    tripId?: string;
    purpose?: string;
  };
}

export interface DayWrapUp {
  date: string; // YYYY-MM-DD
  rawNote: string;
  mood: 1 | 2 | 3 | 4 | 5;
  energy: 1 | 2 | 3 | 4 | 5;
  onePercentWin: string;
  tomorrowTopFocus: string;
  aiSummary: string;
  proposedChanges: ProposedChange[];
  savedAt: string;
}

export type TileType =
  | 'compound'
  | 'scorecard'
  | 'habits'
  | 'badHabits'
  | 'tasks'
  | 'timer'
  | 'location'
  | 'reminders'
  | 'wrapup'
  | 'timeChart'
  | 'identity'
  | 'notes';

export interface TileLayoutItem {
  id: TileType;
  x: number; // column index (0..cols-1)
  y: number; // row index
  w: number; // column span (1..cols)
  h: number; // row span (2..8)
  minW: number;
  minH: number;
  maxW: number;
  maxH: number;
  visible: boolean;
}

export interface UserProfile {
  name: string;
  lifestyle: 'student' | 'employee' | 'freelancer' | 'entrepreneur' | 'homemaker' | 'custom';
  wakeTime: string;
  sleepTime: string;
  dailyGoalMinutes: number;
  defaultGeofenceRadius: number; // 100 or 200
  locationAutoEnabled: boolean;
  simulationMode: boolean;
  aiApiKey?: string; // optional external AI key
  aiProvider: 'offline' | 'openai' | 'gemini';
  activeModules: TileType[];
  notificationsEnabled: boolean;
  survivalMode?: boolean; // Low-energy mode showing core 2-min habits
  monthlyGraceBudget?: number; // default 3 grace days/month
  onboardingComplete?: boolean; // false/undefined opens personalization wizard
}

export interface ActiveTimer {
  running: boolean;
  label: string;
  categoryId: string;
  scorecard: ScorecardRating;
  startedAt: number | null; // epoch ms
  elapsedMs: number;
}

export type OffDayReason =
  | 'rest'
  | 'wedding'
  | 'family'
  | 'sick'
  | 'travel'
  | 'emergency'
  | 'festival'
  | 'other';

export interface OffDayEntry {
  date: string; // YYYY-MM-DD
  reason: OffDayReason;
  note?: string;
  muteNotifications: boolean;
  createdAt: string;
}

export interface AppState {
  version: number;
  profile: UserProfile;
  theme: ThemeId;
  categories: Category[];
  identities: IdentityGoal[];
  habits: Habit[];
  tasks: TaskItem[];
  timeLogs: TimeLog[];
  places: SavedPlace[];
  trips: TripLog[];
  currentPlaceId: string | null; // null = Out of House
  isOutOfHouse: boolean;
  reminders: SmartReminder[];
  wrapUps: Record<string, DayWrapUp>;
  dailyNotes: Record<string, string>;
  timelineBlocks: TimelineBlock[];
  offDays: Record<string, OffDayEntry>;
  tiles: TileLayoutItem[];
  activeTimer: ActiveTimer;
}

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  kind: 'info' | 'success' | 'warning' | 'reminder';
}
