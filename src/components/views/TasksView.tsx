import React, { useState } from 'react';
import { Check, Compass, Plus, Trash2 } from 'lucide-react';
import type { AppState, IdentityGoal, RoutineBlock, ScorecardRating, TaskItem } from '../../types';
import { toDateKey, uid } from '../../utils/date';
import { ScorecardBadge, ScorecardSelector } from '../ScorecardBadge';

interface TasksViewProps {
  state: AppState;
  onToggleTask: (taskId: string) => void;
  onAddTask: (task: TaskItem) => void;
  onDeleteTask: (taskId: string) => void;
  onSetTaskScorecard: (taskId: string, rating: ScorecardRating) => void;
  onAddIdentity: (goal: IdentityGoal) => void;
  onVoteIdentity: (id: string, delta: number) => void;
  onDeleteIdentity: (id: string) => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  state,
  onToggleTask,
  onAddTask,
  onDeleteTask,
  onSetTaskScorecard,
  onAddIdentity,
  onVoteIdentity,
  onDeleteIdentity,
}) => {
  const today = toDateKey();
  const [title, setTitle] = useState('');
  const [scorecard, setScorecard] = useState<ScorecardRating>('+');
  const [priority, setPriority] = useState<TaskItem['priority']>('medium');
  const [categoryId, setCategoryId] = useState(state.categories[0]?.id ?? 'career');
  const [routineBlock, setRoutineBlock] = useState<RoutineBlock>('morning');
  const [estimatedMinutes, setEstimatedMinutes] = useState(30);
  const [filterBlock, setFilterBlock] = useState<'all' | RoutineBlock>('all');
  const [newIdentity, setNewIdentity] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask({
      id: uid('task'),
      title: title.trim(),
      done: false,
      date: today,
      priority,
      scorecard,
      categoryId,
      estimatedMinutes,
      routineBlock,
    });
    setTitle('');
  };

  const handleIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIdentity.trim()) return;
    onAddIdentity({
      id: uid('id'),
      statement: newIdentity.trim(),
      categoryId: state.categories[0]?.id ?? 'career',
      targetVotes: 100,
      votes: 1,
    });
    setNewIdentity('');
  };

  const tasks = state.tasks.filter((t) => filterBlock === 'all' || t.routineBlock === filterBlock);

  return (
    <div className="space-y-6 animate-in pb-10">
      <div>
        <h1 className="text-2xl font-extrabold text-text">Daily Tasks &amp; Identities</h1>
        <p className="text-xs text-muted">
          Organize your day by routine block, priority, time estimate, and Habit Scorecard rating.
        </p>
      </div>

      <form onSubmit={handleAdd} className="tile-card p-5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a task or life errand..."
            className="md:col-span-2 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm focus:outline-none focus:border-accent"
          />
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-surface-2 border border-border text-xs"
          >
            {state.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={routineBlock}
            onChange={(e) => setRoutineBlock(e.target.value as RoutineBlock)}
            className="px-3 py-2.5 rounded-xl bg-surface-2 border border-border text-xs"
          >
            <option value="morning">Morning</option>
            <option value="afternoon">Afternoon</option>
            <option value="evening">Evening</option>
            <option value="anytime">Anytime</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <ScorecardSelector value={scorecard} onChange={setScorecard} />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskItem['priority'])}
              className="px-2.5 py-1.5 rounded-xl bg-surface-2 border border-border text-xs"
            >
              <option value="high">High Priority</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs text-muted">
              <span>Est:</span>
              <input
                type="number"
                min={5}
                max={480}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="w-16 px-2 py-1 rounded-lg bg-surface-2 border border-border text-xs text-text"
              />
              <span>min</span>
            </label>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
          >
            <Plus className="w-4 h-4" /> Add Task
          </button>
        </div>
      </form>

      <div className="flex flex-wrap gap-2">
        {(['all', 'morning', 'afternoon', 'evening', 'anytime'] as const).map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => setFilterBlock(b)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize border ${
              filterBlock === b
                ? 'bg-accent text-[var(--accent-text)] border-accent'
                : 'bg-surface border-border text-muted hover:text-text'
            }`}
          >
            {b}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {tasks.map((t) => {
          const cat = state.categories.find((c) => c.id === t.categoryId);
          return (
            <div
              key={t.id}
              className={`tile-card p-3.5 flex items-center gap-3 transition-opacity ${
                t.done ? 'opacity-65' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleTask(t.id)}
                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                  t.done ? 'bg-pos border-pos text-white' : 'border-muted hover:border-accent'
                }`}
              >
                {t.done && <Check className="w-3.5 h-3.5" />}
              </button>
              <div className="flex-1 min-w-0">
                <div className={`text-sm font-semibold truncate ${t.done ? 'line-through text-muted' : 'text-text'}`}>
                  {t.title}
                </div>
                <div className="text-[11px] text-muted">
                  {cat?.name} · {t.routineBlock} · {t.estimatedMinutes} min · {t.priority}
                </div>
              </div>
              <ScorecardBadge
                value={t.scorecard}
                showLabel
                onChange={(next) => onSetTaskScorecard(t.id, next)}
              />
              <button
                type="button"
                onClick={() => onDeleteTask(t.id)}
                className="p-1.5 rounded-lg text-muted hover:text-neg hover:bg-neg-soft"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="tile-card p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-accent" />
            <div>
              <h2 className="text-base font-bold">Identity-Based Goals</h2>
              <p className="text-xs text-muted">Every action you take is a vote for the person you wish to become.</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleIdentity} className="flex gap-2">
          <input
            value={newIdentity}
            onChange={(e) => setNewIdentity(e.target.value)}
            placeholder='e.g., "I am a calm, punctual person"'
            className="flex-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
          >
            Add Identity
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {state.identities.map((idg) => {
            const pct = Math.min(100, Math.round((idg.votes / Math.max(1, idg.targetVotes)) * 100));
            return (
              <div key={idg.id} className="p-3.5 rounded-2xl bg-surface-2/60 border border-border space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-bold text-text">{idg.statement}</div>
                  <button
                    type="button"
                    onClick={() => onDeleteIdentity(idg.id)}
                    className="p-1 rounded-lg text-muted hover:text-neg hover:bg-neg-soft shrink-0"
                    title="Remove identity goal"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="h-2 rounded-full bg-surface overflow-hidden">
                  <div className="h-full bg-accent rounded-full transition-all" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span className="whitespace-nowrap">
                    {idg.votes} / {idg.targetVotes} votes
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onVoteIdentity(idg.id, -1)}
                      className="px-2 py-0.5 rounded-lg bg-surface border border-border text-muted font-bold hover:text-neg"
                      title="Undo 1 vote"
                    >
                      −1
                    </button>
                    <button
                      type="button"
                      onClick={() => onVoteIdentity(idg.id, 1)}
                      className="px-2 py-0.5 rounded-lg bg-accent-soft text-accent font-bold hover:opacity-85"
                    >
                      +1 Vote
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
