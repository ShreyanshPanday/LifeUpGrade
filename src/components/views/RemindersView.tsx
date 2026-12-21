import React, { useState } from 'react';
import { Bell, BellRing, Clock, MapPin, Plus, Sparkles, Trash2, Zap } from 'lucide-react';
import type { AppState, ReminderMode, ReminderRepeat, ScorecardRating, SmartReminder } from '../../types';
import type { SystemNotificationPermission } from '../../utils/notifications';
import { toDateKey, uid } from '../../utils/date';
import { ScorecardBadge, ScorecardSelector } from '../ScorecardBadge';

interface RemindersViewProps {
  state: AppState;
  notificationPermission: SystemNotificationPermission;
  lastDeliveryDetail?: string | null;
  onAddReminder: (r: SmartReminder) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onTestReminder: (r: SmartReminder) => void;
  onRequestNotifications: () => void;
}

export const RemindersView: React.FC<RemindersViewProps> = ({
  state,
  notificationPermission,
  lastDeliveryDetail,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  onTestReminder,
  onRequestNotifications,
}) => {
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<ReminderMode>('both');
  const [date, setDate] = useState(toDateKey());
  const [time, setTime] = useState('18:00');
  const [timeWindowMinutes, setTimeWindowMinutes] = useState(60);
  const [repeat, setRepeat] = useState<ReminderRepeat>('daily');
  const [placeId, setPlaceId] = useState(state.places[1]?.id ?? state.places[0]?.id ?? '');
  const [placeTrigger, setPlaceTrigger] = useState<'enter' | 'exit'>('enter');
  const [radiusMeters, setRadiusMeters] = useState(200);
  const [scorecard, setScorecard] = useState<ScorecardRating>('+');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddReminder({
      id: uid('rem'),
      title: title.trim(),
      note: note.trim() || undefined,
      mode,
      date: repeat === 'once' ? date : undefined,
      time: mode === 'location' ? undefined : time,
      timeWindowMinutes: mode === 'both' ? timeWindowMinutes : undefined,
      repeat,
      placeId: mode === 'time' ? undefined : placeId,
      placeTrigger: mode === 'time' ? undefined : placeTrigger,
      radiusMeters,
      enabled: true,
      scorecard,
    });
    setTitle('');
    setNote('');
  };

  return (
    <div className="space-y-6 animate-in pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Smart Reminders</h1>
          <p className="text-xs text-muted">
            Trigger by <strong>Date &amp; Time</strong>, by <strong>Location (within 200m)</strong>, or <strong>ONLY when both match</strong>!
          </p>
        </div>
        <div className="flex items-center gap-2">
          {notificationPermission === 'granted' && (
            <button
              type="button"
              onClick={() =>
                onTestReminder({
                  id: 'preview-panel',
                  title: 'LifeUpGrade Notification Panel Test',
                  note: 'This appears in your Windows/Android/macOS notification panel with Mark Done & Snooze!',
                  mode: 'time',
                  repeat: 'once',
                  radiusMeters: 200,
                  enabled: true,
                  scorecard: '+',
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs font-semibold hover:border-accent"
            >
              <Zap className="w-3.5 h-3.5 text-accent" /> Test Panel Alert
            </button>
          )}
          <button
            type="button"
            onClick={onRequestNotifications}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
              notificationPermission === 'granted'
                ? 'bg-pos-soft text-pos border-pos/30'
                : notificationPermission === 'denied'
                ? 'bg-neg-soft text-neg border-neg/30'
                : 'bg-accent text-[var(--accent-text)] border-accent hover:opacity-90'
            }`}
          >
            {notificationPermission === 'granted' ? (
              <>
                <BellRing className="w-4 h-4" /> Notification Panel: ON
              </>
            ) : notificationPermission === 'denied' ? (
              <>
                <Bell className="w-4 h-4" /> Blocked — Allow in Browser
              </>
            ) : (
              <>
                <Bell className="w-4 h-4" /> Enable Notification Panel
              </>
            )}
          </button>
        </div>
      </div>

      {/* Clear native OS Notification Panel status strip */}
      <div
        className={`tile-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
          notificationPermission === 'granted' ? 'border-pos/30' : 'border-accent/35'
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <BellRing
            className={`w-4 h-4 mt-0.5 shrink-0 ${
              notificationPermission === 'granted' ? 'text-pos' : 'text-accent'
            }`}
          />
          <div className="min-w-0">
            <div className="font-bold text-text">
              {notificationPermission === 'granted'
                ? 'System Notification Panel Active'
                : notificationPermission === 'denied'
                ? 'Notification Permission Blocked'
                : notificationPermission === 'unsupported'
                ? 'Browser Does Not Expose OS Notification Panel'
                : 'Show Reminders in Your Device Notification Panel'}
            </div>
            <p className="text-[11px] text-muted mt-0.5">
              {notificationPermission === 'granted'
                ? 'Alerts appear in Windows Action Center / Android shade / macOS Notification Center with Mark Done & Snooze 10m buttons, chime, and tap-to-open.'
                : notificationPermission === 'denied'
                ? 'Click the lock/settings icon in your browser address bar, set Notifications to “Allow”, then reload so alerts reach your system panel.'
                : 'Delivered via the LifeUpGrade service worker so reminders pop up in your notification shade like a native app.'}
            </p>
            {lastDeliveryDetail && (
              <p className="text-[11px] text-accent font-medium mt-1">
                Last check: {lastDeliveryDetail}
              </p>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="tile-card p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {([
            { id: 'time', label: 'Time Only', icon: Clock },
            { id: 'location', label: 'Location Only (200m)', icon: MapPin },
            { id: 'both', label: 'Time + Location Together', icon: Sparkles },
          ] as { id: ReminderMode; label: string; icon: React.FC<{ className?: string }> }[]).map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                  mode === opt.id
                    ? 'bg-accent text-[var(--accent-text)] border-accent'
                    : 'bg-surface-2 border-border text-muted hover:text-text'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {opt.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Reminder title (e.g., Grab gym bag, Call Mom)"
            className="px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm focus:outline-none focus:border-accent"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional cue / note"
            className="px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm focus:outline-none focus:border-accent"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(mode === 'time' || mode === 'both') && (
            <>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Time</span>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Repeat</span>
                <select
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value as ReminderRepeat)}
                  className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                >
                  <option value="daily">Daily</option>
                  <option value="weekdays">Weekdays</option>
                  <option value="weekly">Weekly</option>
                  <option value="once">One Date</option>
                </select>
              </label>
              {repeat === 'once' && (
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-muted">Date</span>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                  />
                </label>
              )}
              {mode === 'both' && (
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-muted">Window (minutes)</span>
                  <input
                    type="number"
                    min={10}
                    max={240}
                    value={timeWindowMinutes}
                    onChange={(e) => setTimeWindowMinutes(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                  />
                </label>
              )}
            </>
          )}

          {(mode === 'location' || mode === 'both') && (
            <>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Saved Location</span>
                <select
                  value={placeId}
                  onChange={(e) => setPlaceId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                >
                  {state.places.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Trigger</span>
                <select
                  value={placeTrigger}
                  onChange={(e) => setPlaceTrigger(e.target.value as 'enter' | 'exit')}
                  className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                >
                  <option value="enter">Arrive within radius</option>
                  <option value="exit">Leave radius</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Radius</span>
                <select
                  value={radiusMeters}
                  onChange={(e) => setRadiusMeters(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
                >
                  <option value={100}>100 m</option>
                  <option value={150}>150 m</option>
                  <option value={200}>200 m</option>
                  <option value={300}>300 m</option>
                </select>
              </label>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted">Scorecard:</span>
            <ScorecardSelector value={scorecard} onChange={setScorecard} />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
          >
            <Plus className="w-4 h-4" /> Save Reminder
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {state.reminders.map((r) => {
          const place = state.places.find((p) => p.id === r.placeId);
          return (
            <div
              key={r.id}
              className={`tile-card p-4 flex flex-col gap-3 transition-opacity ${
                r.enabled ? '' : 'opacity-60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-text">{r.title}</span>
                    <ScorecardBadge value={r.scorecard} />
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-accent-soft text-accent">
                      {r.mode === 'both' ? 'Time + Place' : r.mode}
                    </span>
                  </div>
                  {r.note && <p className="text-xs text-muted">{r.note}</p>}
                  <div className="text-[11px] font-medium text-text/80 pt-1">
                    {r.mode === 'time' && `⏰ ${r.time} · ${r.repeat}${r.date ? ` (${r.date})` : ''}`}
                    {r.mode === 'location' &&
                      `📍 ${r.placeTrigger === 'exit' ? 'Leaving' : 'Within ' + r.radiusMeters + 'm of'} ${place?.name ?? 'place'}`}
                    {r.mode === 'both' &&
                      `⏰ ${r.time} (±${Math.round((r.timeWindowMinutes ?? 60) / 2)}m) AND 📍 ${
                        r.placeTrigger === 'exit' ? 'Leave' : 'Arrive'
                      } ${place?.name ?? 'place'} (${r.radiusMeters}m)`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleReminder(r.id)}
                  className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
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
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
                <button
                  type="button"
                  onClick={() => onTestReminder(r)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-2 text-[11px] font-semibold hover:bg-accent-soft hover:text-accent"
                >
                  <Zap className="w-3 h-3" /> Test Alert
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteReminder(r.id)}
                  className="p-1.5 rounded-lg text-muted hover:text-neg hover:bg-neg-soft"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
