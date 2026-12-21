import React, { useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Mic,
  MicOff,
  Moon,
  Navigation,
  Sparkles,
  Trash2,
  X,
  Calendar,
} from 'lucide-react';
import type { AppState, DayWrapUp, ProposedChange } from '../../types';
import { analyzeWrapUpOffline } from '../../utils/aiParser';
import { addDays, formatFriendlyDate, formatTime, toDateKey } from '../../utils/date';

interface WrapUpViewProps {
  state: AppState;
  onSaveWrapUp: (wrap: DayWrapUp) => void;
  onDeleteWrapUp: (dateKey: string) => void;
  onApplyProposed: (dateKey: string, changeId: string) => void;
  onDenyProposed: (dateKey: string, changeId: string) => void;
  onConfirmTrip: (tripId: string, purpose: string, categoryId: string) => void;
  onDeleteTrip: (tripId: string) => void;
}

const MOOD_EMOJIS = ['😫', '😕', '😐', '🙂', '🤩'];

export const WrapUpView: React.FC<WrapUpViewProps> = ({
  state,
  onSaveWrapUp,
  onDeleteWrapUp,
  onApplyProposed,
  onDenyProposed,
  onConfirmTrip,
  onDeleteTrip,
}) => {
  const today = toDateKey();
  const [selectedDate, setSelectedDate] = useState(today);
  const existing = state.wrapUps[selectedDate];

  const [rawNote, setRawNote] = useState(existing?.rawNote ?? '');
  const [mood, setMood] = useState<1 | 2 | 3 | 4 | 5>(existing?.mood ?? 4);
  const [energy, setEnergy] = useState<1 | 2 | 3 | 4 | 5>(existing?.energy ?? 4);
  const [onePercentWin, setOnePercentWin] = useState(existing?.onePercentWin ?? '');
  const [tomorrowTopFocus, setTomorrowTopFocus] = useState(existing?.tomorrowTopFocus ?? '');
  const [analyzing, setAnalyzing] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recRef = useRef<{ stop: () => void } | null>(null);

  const toggleVoice = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNotice('Voice dictation is not supported in this browser — Chrome/Edge/Android Chrome work best.');
      return;
    }
    setVoiceNotice(null);
    const rec = new SpeechRec();
    rec.lang = navigator.language || 'en-US';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev: any) => {
      let chunk = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) chunk += ev.results[i][0].transcript + ' ';
      }
      if (chunk.trim()) {
        setRawNote((prev) => (prev ? `${prev.trim()} ${chunk.trim()}` : chunk.trim()));
      }
    };
    rec.onerror = () => {
      setListening(false);
      setVoiceNotice('Microphone stopped or permission denied.');
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  };

  const switchDate = (dk: string) => {
    setSelectedDate(dk);
    const w = state.wrapUps[dk];
    setRawNote(w?.rawNote ?? '');
    setMood(w?.mood ?? 4);
    setEnergy(w?.energy ?? 4);
    setOnePercentWin(w?.onePercentWin ?? '');
    setTomorrowTopFocus(w?.tomorrowTopFocus ?? '');
  };

  const handleAnalyze = () => {
    if (!rawNote.trim()) return;
    setAnalyzing(true);
    setTimeout(() => {
      const { summary, proposed } = analyzeWrapUpOffline(rawNote, state, selectedDate);
      const saved: DayWrapUp = {
        date: selectedDate,
        rawNote: rawNote.trim(),
        mood,
        energy,
        onePercentWin: onePercentWin.trim(),
        tomorrowTopFocus: tomorrowTopFocus.trim(),
        aiSummary: summary,
        proposedChanges: proposed,
        savedAt: new Date().toISOString(),
      };
      onSaveWrapUp(saved);
      setAnalyzing(false);
    }, 350);
  };

  const currentWrap = state.wrapUps[selectedDate];
  const pendingChanges: ProposedChange[] = (currentWrap?.proposedChanges ?? []).filter(
    (c) => c.status === 'pending'
  );
  const unconfirmedTrips = state.trips.filter((t) => !t.confirmed && t.date === selectedDate);
  const historyDates = Object.keys(state.wrapUps).sort().reverse();

  return (
    <div className="space-y-6 animate-in pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text flex items-center gap-2">
            <Moon className="w-6 h-6 text-accent" /> Day Wrap-Up &amp; AI Review
          </h1>
          <p className="text-xs text-muted">
            Summarize your day in plain English. AI saves your note and suggests tracker updates — <strong>nothing changes unless you Confirm!</strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => switchDate(addDays(selectedDate, -1))}
            className="px-3 py-1.5 rounded-xl bg-surface border border-border text-xs font-semibold"
          >
            ← Prev
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => switchDate(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-surface border border-border text-xs font-semibold"
          />
          <button
            type="button"
            disabled={selectedDate === today}
            onClick={() => switchDate(addDays(selectedDate, 1))}
            className="px-3 py-1.5 rounded-xl bg-surface border border-border text-xs font-semibold disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      </div>

      {/* Main Wrap-Up Editor */}
      <div className="tile-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-muted">Mood:</span>
            {([1, 2, 3, 4, 5] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMood(m)}
                className={`w-9 h-9 rounded-xl text-lg transition-all ${
                  mood === m ? 'bg-accent-soft ring-2 ring-accent scale-110' : 'bg-surface-2 hover:scale-105'
                }`}
              >
                {MOOD_EMOJIS[m - 1]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-muted">Energy:</span>
            {([1, 2, 3, 4, 5] as const).map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setEnergy(e)}
                className={`w-8 h-8 rounded-xl text-xs font-bold transition-all ${
                  energy === e
                    ? 'bg-accent text-[var(--accent-text)]'
                    : 'bg-surface-2 text-muted hover:text-text'
                }`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-text">
              How did {formatFriendlyDate(selectedDate)} go?
            </span>
            <button
              type="button"
              onClick={toggleVoice}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border transition-all ${
                listening
                  ? 'bg-neg text-white border-neg animate-pulse'
                  : 'bg-surface-2 border-border text-text hover:border-accent'
              }`}
            >
              {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-accent" />}
              {listening ? 'Stop Voice' : 'Speak Your Day'}
            </button>
          </div>
          {voiceNotice && <p className="text-[11px] text-accent">{voiceNotice}</p>}
          <textarea
            rows={5}
            value={rawNote}
            onChange={(e) => setRawNote(e.target.value)}
            placeholder='Type or tap "Speak Your Day": "Went to the gym for 45 min, read 12 pages of Atomic Habits, finished my work notes, drank water this morning, and left the house for groceries. Tomorrow I need to call the dentist."'
            className="w-full rounded-2xl bg-surface-2/70 border border-border p-4 text-sm text-text leading-relaxed focus:outline-none focus:border-accent resize-y"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-muted">My 1% Win Today</span>
            <input
              value={onePercentWin}
              onChange={(e) => setOnePercentWin(e.target.value)}
              placeholder="One tiny improvement that moved the needle..."
              className="w-full px-3.5 py-2 rounded-xl bg-surface-2 border border-border text-xs"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-muted">Tomorrow’s #1 Focus</span>
            <input
              value={tomorrowTopFocus}
              onChange={(e) => setTomorrowTopFocus(e.target.value)}
              placeholder="What makes tomorrow a +1% day?"
              className="w-full px-3.5 py-2 rounded-xl bg-surface-2 border border-border text-xs"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
          <span className="text-[11px] text-muted">
            Works 100% offline using LifeUpGrade’s built-in smart parser · Saved to {selectedDate}
          </span>
          <button
            type="button"
            disabled={!rawNote.trim() || analyzing}
            onClick={handleAnalyze}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold hover:opacity-90 disabled:opacity-45"
          >
            <Sparkles className="w-4 h-4" />
            {analyzing ? 'Analyzing your day...' : 'Save Note & Analyze Changes'}
          </button>
        </div>
      </div>

      {/* AI Proposed Changes Review Panel (Confirm / Deny) */}
      {currentWrap && (
        <div className="tile-card p-5 space-y-4 border-accent/40">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-text flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-accent" /> AI Summary &amp; Proposed Tracker Updates
              </h2>
              <p className="text-xs text-muted mt-1">{currentWrap.aiSummary}</p>
            </div>
            {pendingChanges.length > 1 && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => pendingChanges.forEach((c) => onDenyProposed(selectedDate, c.id))}
                  className="px-3 py-1.5 rounded-xl bg-surface-2 text-xs font-semibold text-muted hover:text-neg"
                >
                  Deny All
                </button>
                <button
                  type="button"
                  onClick={() => pendingChanges.forEach((c) => onApplyProposed(selectedDate, c.id))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-pos text-white text-xs font-bold"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Confirm All
                </button>
              </div>
            )}
          </div>

          {currentWrap.proposedChanges.length > 0 && (
            <div className="space-y-2">
              {currentWrap.proposedChanges.map((change) => (
                <div
                  key={change.id}
                  className={`flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all ${
                    change.status === 'confirmed'
                      ? 'bg-pos-soft/50 border-pos/30'
                      : change.status === 'denied'
                      ? 'bg-surface-2/40 border-border/50 opacity-60'
                      : 'bg-surface-2/70 border-accent/35'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-text">{change.title}</div>
                    <div className="text-[11px] text-muted">{change.detail}</div>
                  </div>

                  {change.status === 'pending' ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onDenyProposed(selectedDate, change.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface border border-border text-xs font-semibold text-neg hover:bg-neg-soft"
                      >
                        <X className="w-3.5 h-3.5" /> Deny
                      </button>
                      <button
                        type="button"
                        onClick={() => onApplyProposed(selectedDate, change.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-pos text-white text-xs font-bold hover:opacity-90"
                      >
                        <Check className="w-3.5 h-3.5" /> Confirm
                      </button>
                    </div>
                  ) : (
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                        change.status === 'confirmed'
                          ? 'bg-pos-soft text-pos'
                          : 'bg-surface-2 text-muted'
                      }`}
                    >
                      {change.status === 'confirmed' ? 'Added to Tracker' : 'Denied (Skipped)'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick Nightly Trip Confirmation right inside Wrap-Up */}
      {unconfirmedTrips.length > 0 && (
        <div className="tile-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-text flex items-center gap-1.5">
            <Navigation className="w-4 h-4 text-accent" /> Confirm Today’s Trips ({unconfirmedTrips.length})
          </h2>
          {unconfirmedTrips.map((trip) => (
            <div key={trip.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-surface-2/60">
              <div className="text-xs">
                <strong>{trip.placeName}</strong> · {formatTime(trip.arrivedAt)}
                {trip.leftAt ? ` – ${formatTime(trip.leftAt)}` : ''}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['Work Commute', 'Errands / Shopping', 'Gym / Exercise', 'Meeting Friends'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      onConfirmTrip(trip.id, preset, state.categories[0]?.id ?? 'career')
                    }
                    className="px-2.5 py-1 rounded-lg bg-surface border border-border text-[11px] font-semibold hover:bg-accent-soft hover:text-accent"
                  >
                    {preset}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onDeleteTrip(trip.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neg-soft text-neg text-[11px] font-bold hover:opacity-85"
                  title="Deny and remove this trip"
                >
                  <X className="w-3 h-3" /> Deny / Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Past Wrap-Ups */}
      {historyDates.length > 0 && (
        <div className="tile-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-text flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-accent" /> Journal Archive
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {historyDates.map((dk) => {
              const w = state.wrapUps[dk];
              return (
                <div
                  key={dk}
                  className={`p-3.5 rounded-2xl border flex items-start justify-between gap-2 transition-all ${
                    dk === selectedDate ? 'border-accent bg-accent-soft/60' : 'border-border bg-surface-2/40 hover:border-accent/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => switchDate(dk)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-text">
                      <span>{formatFriendlyDate(dk)} ({dk})</span>
                      <span>{MOOD_EMOJIS[w.mood - 1]}</span>
                    </div>
                    <p className="text-xs text-muted line-clamp-2 mt-1">{w.rawNote}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteWrapUp(dk)}
                    className="p-1.5 rounded-lg text-muted hover:text-neg hover:bg-neg-soft shrink-0"
                    title="Delete wrap-up entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
