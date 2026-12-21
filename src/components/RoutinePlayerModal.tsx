import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, FastForward, Pause, Play, Plus, X, Sparkles } from 'lucide-react';
import type { Habit, RoutineBlock } from '../types';
import { playReminderChime } from '../utils/notifications';

interface RoutinePlayerModalProps {
  open: boolean;
  block: RoutineBlock;
  habits: Habit[];
  onClose: () => void;
  onCompleteHabit: (habitId: string) => void;
}

export const RoutinePlayerModal: React.FC<RoutinePlayerModalProps> = ({
  open,
  block,
  habits,
  onClose,
  onCompleteHabit,
}) => {
  const queue = habits.filter((h) => h.active && h.kind === 'build' && h.routineBlock === block);
  const [stepIdx, setStepIdx] = useState(0);
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [finished, setFinished] = useState(false);

  const current = queue[stepIdx];

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
    setFinished(false);
    setRunning(false);
    const first = queue[0];
    setSecondsLeft(Math.max(60, (first?.targetMinutes ?? 5) * 60));
  }, [open, block]);

  useEffect(() => {
    if (!open || !running || finished || !current) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          playReminderChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [open, running, finished, current]);

  if (!open) return null;

  const totalSec = Math.max(60, (current?.targetMinutes ?? 5) * 60);
  const pct = Math.max(0, Math.min(100, Math.round(((totalSec - secondsLeft) / totalSec) * 100)));
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const advance = (markDone: boolean) => {
    if (markDone && current) {
      onCompleteHabit(current.id);
      playReminderChime();
    }
    if (stepIdx + 1 >= queue.length) {
      setRunning(false);
      setFinished(true);
      return;
    }
    const next = queue[stepIdx + 1];
    setStepIdx(stepIdx + 1);
    setSecondsLeft(Math.max(60, (next?.targetMinutes ?? 5) * 60));
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-in"
      onClick={onClose}
    >
      <div
        className="tile-card w-full max-w-md max-h-[90vh] overflow-y-auto custom-scroll p-6 space-y-5 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-muted hover:text-text hover:bg-surface-2"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-accent">
            Guided Routine Flow · {block}
          </span>
          <h2 className="text-lg font-extrabold text-text mt-0.5">
            {finished ? 'Routine Complete! 🎉' : queue.length === 0 ? 'No habits in this block yet' : current?.title}
          </h2>
        </div>

        {queue.length === 0 ? (
          <p className="text-xs text-muted">Add build habits to your {block} routine to use the step-by-step guided player.</p>
        ) : finished ? (
          <div className="text-center py-6 space-y-3">
            <Sparkles className="w-12 h-12 text-accent mx-auto" />
            <p className="text-sm text-muted">
              You completed your {block} flow — another vote cast for the person you’re becoming!
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
            >
              Finish
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center py-2">
              <div
                className="w-40 h-40 rounded-full flex items-center justify-center relative"
                style={{
                  background: `conic-gradient(var(--accent) ${pct}%, var(--surface-2) ${pct}%)`,
                }}
              >
                <div className="w-32 h-32 rounded-full bg-surface flex flex-col items-center justify-center">
                  <span className="text-3xl font-mono font-extrabold text-text">
                    {mm}:{ss}
                  </span>
                  <span className="text-[11px] text-muted mt-1">
                    Step {stepIdx + 1} of {queue.length}
                  </span>
                </div>
              </div>
              <p className="text-xs text-muted text-center mt-4 px-2">
                2-Min Starter: <strong className="text-text">{current?.twoMinRule}</strong>
              </p>
            </div>

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setSecondsLeft((s) => s + 60)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-surface-2 text-xs font-semibold hover:border-accent border border-border"
                title="Add 1 minute"
              >
                <Plus className="w-3.5 h-3.5" /> 1m
              </button>
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {running ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => advance(false)}
                className="p-2.5 rounded-xl bg-surface-2 border border-border text-muted hover:text-text"
                title="Skip step"
              >
                <FastForward className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => advance(true)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-pos text-white text-xs font-bold hover:opacity-90"
            >
              <Check className="w-4 h-4" /> Complete &amp; Next Step
            </button>
          </>
        )}
      </div>
    </div>,
    document.body
  );
};
