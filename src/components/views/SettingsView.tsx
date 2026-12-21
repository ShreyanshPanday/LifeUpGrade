import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Download, Palette, RotateCcw, Sparkles, Upload, User, WifiOff } from 'lucide-react';
import type { AppState, ThemeId, UserProfile } from '../../types';
import { THEMES } from '../../themes/themes';
import {
  exportHabitsCSV,
  exportStateJSON,
  exportTasksCSV,
  exportTimeLogsCSV,
  exportWrapUpsCSV,
  parseImportedJSON,
} from '../../utils/storage';

interface SettingsViewProps {
  state: AppState;
  onSelectTheme: (id: ThemeId) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onImportState: (next: AppState) => void;
  onResetFresh: () => void;
  onLoadDemo: () => void;
  onOpenOnboarding: () => void;
  onNotify: (title: string, message: string, kind?: 'success' | 'warning' | 'info') => void;
}

const LIFESTYLES: { id: UserProfile['lifestyle']; label: string; desc: string }[] = [
  { id: 'student', label: 'Student', desc: 'Classes, study blocks & exams' },
  { id: 'employee', label: 'Employee', desc: 'Commute, deep work & balance' },
  { id: 'freelancer', label: 'Freelancer', desc: 'Flexible blocks & client goals' },
  { id: 'entrepreneur', label: 'Founder', desc: 'High-leverage craft & health' },
  { id: 'homemaker', label: 'Homemaker', desc: 'Household flow & self-care' },
  { id: 'custom', label: 'Custom', desc: 'Your own personal blueprint' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  onSelectTheme,
  onUpdateProfile,
  onImportState,
  onResetFresh,
  onLoadDemo,
  onOpenOnboarding,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [showResetModal, setShowResetModal] = useState(false);

  const handleExport = () => {
    const json = exportStateJSON(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifeupgrade-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Backup exported', 'Saved JSON snapshot of all offline data.', 'success');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedJSON(String(reader.result));
      if (!parsed) {
        onNotify('Invalid backup', 'Could not read that JSON file.', 'warning');
        return;
      }
      onImportState(parsed);
      onNotify('Backup restored', 'Your LifeUpGrade data has been imported.', 'success');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const downloadCSV = (filename: string, csv: string) => {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('CSV exported', `Downloaded ${filename}`, 'success');
  };

  return (
    <div className="space-y-6 animate-in pb-10">
      <div>
        <h1 className="text-2xl font-extrabold text-text">Personalize &amp; Settings</h1>
        <p className="text-xs text-muted">
          Tailor LifeUpGrade to your exact lifestyle, pick from 8 themes, and back up your offline data anytime.
        </p>
      </div>

      {/* Theme Gallery */}
      <div className="tile-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="w-5 h-5 text-accent" />
          <h2 className="text-base font-bold">Themes ({THEMES.length})</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {THEMES.map((t) => {
            const active = state.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTheme(t.id)}
                className={`p-3.5 rounded-2xl border text-left transition-all space-y-2 ${
                  active
                    ? 'border-accent bg-accent-soft ring-2 ring-accent/25'
                    : 'border-border bg-surface-2/40 hover:border-accent/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-text">{t.name}</span>
                  {active && <Check className="w-4 h-4 text-accent" />}
                </div>
                <div className="text-[10px] text-muted">{t.tagline}</div>
                <div className="flex gap-1">
                  {t.swatches.map((hex, i) => (
                    <span
                      key={i}
                      style={{ backgroundColor: hex }}
                      className="flex-1 h-4 rounded-md border border-black/10"
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lifestyle Profile */}
      <div className="tile-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <User className="w-5 h-5 text-accent" />
          <h2 className="text-base font-bold">Lifestyle &amp; Daily Routine</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-muted">Your Name</span>
            <input
              value={state.profile.name}
              onChange={(e) => onUpdateProfile({ name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-muted">Wake Time</span>
            <input
              type="time"
              value={state.profile.wakeTime}
              onChange={(e) => onUpdateProfile({ wakeTime: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-muted">Sleep Time</span>
            <input
              type="time"
              value={state.profile.sleepTime}
              onChange={(e) => onUpdateProfile({ sleepTime: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-muted">Default Geofence Radius</span>
            <select
              value={state.profile.defaultGeofenceRadius}
              onChange={(e) => onUpdateProfile({ defaultGeofenceRadius: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm"
            >
              <option value={100}>100 meters</option>
              <option value={150}>150 meters</option>
              <option value={200}>200 meters</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2">
          {LIFESTYLES.map((ls) => {
            const active = state.profile.lifestyle === ls.id;
            return (
              <button
                key={ls.id}
                type="button"
                onClick={() => onUpdateProfile({ lifestyle: ls.id })}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  active ? 'border-accent bg-accent-soft' : 'border-border bg-surface-2/40 hover:border-accent/40'
                }`}
              >
                <div className="text-xs font-bold text-text">{ls.label}</div>
                <div className="text-[10px] text-muted mt-0.5">{ls.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Offline Data & PWA */}
      <div className="tile-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <WifiOff className="w-5 h-5 text-accent" />
          <div>
            <h2 className="text-base font-bold">Offline Storage &amp; Backup</h2>
            <p className="text-xs text-muted">
              100% private &amp; stored locally on your device (localStorage + IndexedDB). Install to your PC or phone from your browser menu (“Install LifeUpGrade” / “Add to Home Screen”).
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
          >
            <Download className="w-4 h-4" /> Export JSON Backup
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-2 border border-border text-text text-xs font-semibold hover:border-accent"
          >
            <Upload className="w-4 h-4" /> Import JSON Backup
          </button>
          <input ref={fileRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent-soft text-accent text-xs font-bold"
          >
            <Sparkles className="w-4 h-4" /> Customize Setup Wizard
          </button>
          <button
            type="button"
            onClick={() => setShowResetModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-neg-soft text-neg text-xs font-semibold ml-auto"
          >
            <RotateCcw className="w-4 h-4" /> Reset All Data
          </button>
        </div>
        <div className="pt-3 border-t border-border space-y-2">
          <div className="text-xs font-bold text-text">Export Spreadsheet-Ready CSV Files</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadCSV('lifeupgrade-habits.csv', exportHabitsCSV(state))}
              className="px-3 py-1.5 rounded-xl bg-surface-2 border border-border text-xs font-semibold hover:border-accent"
            >
              Habits CSV
            </button>
            <button
              type="button"
              onClick={() => downloadCSV('lifeupgrade-time-logs.csv', exportTimeLogsCSV(state))}
              className="px-3 py-1.5 rounded-xl bg-surface-2 border border-border text-xs font-semibold hover:border-accent"
            >
              Time Logs CSV
            </button>
            <button
              type="button"
              onClick={() => downloadCSV('lifeupgrade-tasks.csv', exportTasksCSV(state))}
              className="px-3 py-1.5 rounded-xl bg-surface-2 border border-border text-xs font-semibold hover:border-accent"
            >
              Tasks CSV
            </button>
            <button
              type="button"
              onClick={() => downloadCSV('lifeupgrade-wrapups.csv', exportWrapUpsCSV(state))}
              className="px-3 py-1.5 rounded-xl bg-surface-2 border border-border text-xs font-semibold hover:border-accent"
            >
              Wrap-Up Journal CSV
            </button>
          </div>
        </div>
      </div>

      {/* Custom In-App Reset Modal (works reliably on Android WebView — never uses window.confirm!) */}
      {showResetModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
            onClick={() => setShowResetModal(false)}
          >
            <div
              className="tile-card w-full max-w-md p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <h3 className="text-lg font-extrabold text-text">Reset LifeUpGrade Data?</h3>
                <p className="text-xs text-muted mt-1">
                  This clears all saved habits, tasks, notes, time logs, trips, and settings from this device (localStorage &amp; IndexedDB). Export a JSON backup first if you want to keep anything!
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowResetModal(false);
                    onResetFresh();
                  }}
                  className="w-full py-2.5 rounded-xl bg-neg text-white text-xs font-bold hover:opacity-90"
                >
                  Wipe Everything &amp; Start Fresh Setup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowResetModal(false);
                    onLoadDemo();
                  }}
                  className="w-full py-2.5 rounded-xl bg-surface-2 border border-border text-text text-xs font-semibold hover:border-accent"
                >
                  Reset to Sample Demo Data
                </button>
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="w-full py-2 rounded-xl text-xs font-semibold text-muted hover:text-text"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
