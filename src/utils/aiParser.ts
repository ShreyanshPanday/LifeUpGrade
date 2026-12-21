import type { AppState, ProposedChange, ScorecardRating } from '../types';
import { uid } from './date';

const NEGATIVE_CUES = [
  'scrolled',
  'doomscroll',
  'social media',
  'instagram',
  'tiktok',
  'youtube',
  'binge',
  'junk food',
  'fast food',
  'skipped',
  'procrastinat',
  'stayed up late',
  'smoked',
  'wasted',
  'gaming too much',
  'sugar',
  'soda',
];

const POSITIVE_CUES = [
  'read',
  'gym',
  'workout',
  'exercise',
  'run',
  'walk',
  'jog',
  'meditat',
  'study',
  'studied',
  'coded',
  'coding',
  'journal',
  'water',
  'hydrated',
  'sleep early',
  'focused',
  'deep work',
  'practice',
  'learned',
  'clean',
  'cooked',
  'healthy',
];

function extractMinutes(sentence: string): number | null {
  const hrMin = sentence.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\s*(?:and\s*)?(\d+)?\s*(?:m|min|mins|minutes)?/i);
  if (hrMin) {
    const h = parseFloat(hrMin[1]) || 0;
    const m = parseFloat(hrMin[2]) || 0;
    return Math.round(h * 60 + m);
  }
  const mins = sentence.match(/(\d+)\s*(?:m|min|mins|minute|minutes)\b/i);
  if (mins) {
    return parseInt(mins[1], 10);
  }
  const pages = sentence.match(/(\d+)\s*pages?\b/i);
  if (pages) {
    return Math.max(10, Math.round(parseInt(pages[1], 10) * 1.8));
  }
  return null;
}

function guessCategoryId(sentence: string, state: AppState): string {
  const s = sentence.toLowerCase();
  const map: [string[], string[]][] = [
    [['gym', 'workout', 'run', 'jog', 'walk', 'yoga', 'exercise', 'sleep', 'water', 'diet', 'cook', 'food'], ['health', 'fitness']],
    [['work', 'office', 'meeting', 'project', 'client', 'email', 'code', 'coding', 'career', 'job'], ['career', 'work']],
    [['study', 'studied', 'read', 'book', 'course', 'learn', 'lecture', 'college', 'school', 'class', 'exam'], ['mind', 'learning', 'study']],
    [['family', 'friend', 'mom', 'dad', 'dinner', 'call', 'partner', 'hangout', 'date'], ['social', 'relationships']],
    [['budget', 'money', 'invest', 'save', 'expense', 'finance', 'bank'], ['finance']],
    [['meditat', 'journal', 'breath', 'pray', 'reflect', 'therapy'], ['mind', 'mindfulness']],
    [['movie', 'game', 'gaming', 'music', 'netflix', 'youtube', 'instagram', 'scroll', 'rest'], ['leisure', 'fun']],
  ];
  for (const [keywords, catHints] of map) {
    if (keywords.some((k) => s.includes(k))) {
      const found = state.categories.find((c) =>
        catHints.some((hint) => c.id.toLowerCase().includes(hint) || c.name.toLowerCase().includes(hint))
      );
      if (found) return found.id;
    }
  }
  return state.categories[0]?.id ?? 'career';
}

function guessScorecard(sentence: string): ScorecardRating {
  const s = sentence.toLowerCase();
  if (NEGATIVE_CUES.some((k) => s.includes(k))) return '-';
  if (POSITIVE_CUES.some((k) => s.includes(k))) return '+';
  return '=';
}

function fuzzyMatchWords(haystack: string, needle: string): number {
  const stop = new Set(['the', 'and', 'for', 'with', 'from', 'into', 'that', 'this', 'daily', 'morning', 'evening', 'habit']);
  const hWords = new Set(
    haystack
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stop.has(w))
  );
  const nWords = needle
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stop.has(w));
  if (nWords.length === 0) return 0;
  let hits = 0;
  for (const w of nWords) {
    if (hWords.has(w) || [...hWords].some((hw) => hw.startsWith(w.slice(0, 4)) && w.length >= 4)) {
      hits++;
    }
  }
  return hits / nWords.length;
}

/**
 * Offline-first smart Day Wrap-Up parser.
 * Extracts proposed changes for habits, tasks, time logs, and unconfirmed trips.
 * Nothing is applied until the user explicitly confirms each item!
 */
export function analyzeWrapUpOffline(
  rawNote: string,
  state: AppState,
  dateKey: string
): { summary: string; proposed: ProposedChange[] } {
  const proposed: ProposedChange[] = [];
  const lower = rawNote.toLowerCase();
  const sentences = rawNote
    .split(/[.!?\n;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  // Separate present-tense reflection from future ("tomorrow") sentences
  const isFutureSentence = (s: string) => /\b(tomorrow|next week|later on)\b/i.test(s);
  const pastNoteOnly = sentences.filter((s) => !isFutureSentence(s)).join('. ');

  // 1. Check build habits not yet checked off today
  for (const habit of state.habits) {
    if (!habit.active || habit.history[dateKey]) continue;
    const score = fuzzyMatchWords(pastNoteOnly, habit.title);
    const titleLower = habit.title.toLowerCase();
    const pastLower = pastNoteOnly.toLowerCase();
    const isHit =
      score >= 0.5 ||
      (titleLower.includes('read') && /\bread\b|\bpages\b|\bbook\b/.test(pastLower)) ||
      (titleLower.includes('water') && /\bwater\b|\bhydrat/.test(pastLower)) ||
      (titleLower.includes('workout') || titleLower.includes('exercise') || titleLower.includes('gym')
        ? /\bgym\b|\bworkout\b|\bexercis|\brun\b|\bjog\b/.test(pastLower)
        : false) ||
      (titleLower.includes('meditat') && /\bmeditat/.test(pastLower)) ||
      (titleLower.includes('journal') && /\bjournal|\bwrote\b|\bwrap/.test(pastLower)) ||
      (titleLower.includes('walk') && /\bwalk/.test(pastLower)) ||
      (titleLower.includes('study') && /\bstud(y|ied)|\blearn/.test(pastLower));

    if (!isHit) continue;

    if (habit.kind === 'build') {
      // Check if user said "skipped <habit>" or "didn't <habit>"
      const skipped =
        new RegExp(`(skipped|didn't|did not|missed|forgot).{0,25}(${habit.title.split(' ')[0]})`, 'i').test(pastNoteOnly);
      if (!skipped) {
        proposed.push({
          id: uid('prop'),
          type: 'habit_complete',
          title: `Mark habit done: ${habit.title}`,
          detail: `Detected in your wrap-up note · Scorecard (${habit.scorecard})`,
          confidence: Math.min(0.95, Math.max(0.68, score)),
          status: 'pending',
          payload: { habitId: habit.id, scorecard: habit.scorecard },
        });
      }
    } else {
      // Break habit: did user mention slipping into it?
      const slipped =
        NEGATIVE_CUES.some((k) => pastLower.includes(k) && (titleLower.includes(k.split(' ')[0]) || score >= 0.4)) ||
        score >= 0.5;
      if (slipped) {
        proposed.push({
          id: uid('prop'),
          type: 'habit_slip',
          title: `Log slip on: ${habit.title}`,
          detail: `You mentioned this in your note · Would reset clean streak (you can deny to keep)`,
          confidence: 0.72,
          status: 'pending',
          payload: { habitId: habit.id, scorecard: '-' },
        });
      }
    }
  }

  // 2. Check open tasks today (only against non-future sentences)
  for (const task of state.tasks) {
    if (task.date !== dateKey || task.done) continue;
    const score = fuzzyMatchWords(pastNoteOnly, task.title);
    if (score >= 0.45) {
      proposed.push({
        id: uid('prop'),
        type: 'task_done',
        title: `Complete task: ${task.title}`,
        detail: `Matches your wrap-up note · Scorecard (${task.scorecard})`,
        confidence: Math.min(0.92, score),
        status: 'pending',
        payload: { taskId: task.id, scorecard: task.scorecard },
      });
    }
  }

  // 3. Extract time logs from sentences containing durations
  const seenLabels = new Set<string>();
  for (const sentence of sentences) {
    if (isFutureSentence(sentence)) continue;
    const mins = extractMinutes(sentence);
    if (mins && mins >= 5 && mins <= 720) {
      const catId = guessCategoryId(sentence, state);
      const scorecard = guessScorecard(sentence);
      const shortLabel = sentence.length > 48 ? sentence.slice(0, 45).trim() + '…' : sentence;
      if (seenLabels.has(shortLabel.toLowerCase())) continue;
      seenLabels.add(shortLabel.toLowerCase());
      const catName = state.categories.find((c) => c.id === catId)?.name ?? 'General';
      proposed.push({
        id: uid('prop'),
        type: 'time_log',
        title: `Log ${mins} min → ${catName}`,
        detail: `"${shortLabel}" · Scorecard (${scorecard})`,
        confidence: 0.84,
        status: 'pending',
        payload: { categoryId: catId, minutes: mins, label: shortLabel, scorecard },
      });
    }
  }

  // 4. Match unconfirmed trips ("Out of House") for nightly confirmation
  const unconfirmedTrips = state.trips.filter((t) => !t.confirmed && t.date === dateKey);
  for (const trip of unconfirmedTrips) {
    const matchSentence = sentences.find((s) =>
      isFutureSentence(s)
        ? false
        : trip.placeName === 'Out of House'
        ? /left|went to|drove|commut|outside|errand|shop|market|cafe|office|work|college|school|gym|friend/i.test(s)
        : s.toLowerCase().includes(trip.placeName.toLowerCase())
    );
    if (matchSentence) {
      const catId = guessCategoryId(matchSentence, state);
      const trimmedPurpose =
        matchSentence.length > 64 ? matchSentence.slice(0, 61).trim() + '…' : matchSentence;
      proposed.push({
        id: uid('prop'),
        type: 'trip_confirm',
        title: `Confirm trip (${trip.placeName})`,
        detail: `Tag purpose as: "${trimmedPurpose}"`,
        confidence: 0.78,
        status: 'pending',
        payload: {
          tripId: trip.id,
          purpose: trimmedPurpose,
          categoryId: catId,
        },
      });
    }
  }

  // 5. Extract tomorrow / follow-up tasks
  for (const sentence of sentences) {
    if (/\b(tomorrow|need to|should|will|plan to|must)\b/i.test(sentence)) {
      const cleaned = sentence
        .replace(/^(?:tomorrow[,:\s]+)?(?:i\s+)?(?:need to|should|will|plan to|must|have to|gotta)\s+/i, '')
        .replace(/^tomorrow[,:\s]+/i, '')
        .replace(/^to\s+/i, '')
        .trim();
      if (cleaned.length >= 4 && cleaned.length <= 70) {
        const catId = guessCategoryId(cleaned, state);
        const titled = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
        proposed.push({
          id: uid('prop'),
          type: 'task_add',
          title: `Add task: ${titled}`,
          detail: isFutureSentence(sentence)
            ? 'Detected task for tomorrow from your reflection'
            : 'Detected future intention from your reflection',
          confidence: 0.74,
          status: 'pending',
          payload: {
            label: titled,
            categoryId: catId,
            scorecard: guessScorecard(cleaned),
            minutes: extractMinutes(sentence) ?? 30,
          },
        });
      }
    }
  }

  // Build concise summary
  const posCount = proposed.filter((p) => p.payload.scorecard === '+' || p.type === 'habit_complete').length;
  const timeCount = proposed.filter((p) => p.type === 'time_log').length;
  const totalExtractedMin = proposed
    .filter((p) => p.type === 'time_log')
    .reduce((acc, p) => acc + (p.payload.minutes ?? 0), 0);

  let summary = '';
  if (proposed.length === 0) {
    summary =
      'Note saved! I did not spot any unlogged habits, durations, or trips to update automatically. Mention durations (e.g. "gym 45 min", "studied 2 hours") or habit names anytime for auto-extraction.';
  } else {
    summary = `I found ${proposed.length} potential tracker update${proposed.length === 1 ? '' : 's'} (${posCount} positive highlight${posCount === 1 ? '' : 's'}${
      timeCount > 0 ? `, ${totalExtractedMin} min across ${timeCount} time log${timeCount === 1 ? '' : 's'}` : ''
    }). Review each below — nothing changes until you Confirm!`;
  }

  return { summary, proposed };
}
