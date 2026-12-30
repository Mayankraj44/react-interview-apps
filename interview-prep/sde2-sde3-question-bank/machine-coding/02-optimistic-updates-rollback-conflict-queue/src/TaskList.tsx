import { memo, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { mockConfig, simulateRemoteDelete, simulateRemoteEdit } from './api';
import type { TaskPatch } from './api';
import type { Conflict, TaskView, Toast } from './taskStore';
import { useTasks } from './useTasks';
import './TaskList.css';

export default function TaskList() {
  const { status, loadError, tasks, toasts, pendingCount, addTask, updateTask, deleteTask, resolveConflict, retry, dismissToast } = useTasks();
  const [draft, setDraft] = useState('');

  const onAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    addTask(draft.trim());
    setDraft('');
  };

  return (
    <main className="tasks">
      <header className="tasks__header">
        <h1>Tasks</h1>
        <span className="tasks__sync" role="status" aria-live="polite">
          {pendingCount > 0 ? `Saving ${pendingCount} change${pendingCount > 1 ? 's' : ''}…` : 'All changes saved'}
        </span>
      </header>

      <form onSubmit={onAdd} className="tasks__add">
        <label htmlFor="new-task" className="visually-hidden">New task</label>
        <input id="new-task" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a task…" maxLength={120} />
        <button type="submit" disabled={!draft.trim() || status !== 'ready'}>Add</button>
      </form>

      {status === 'loading' && <p>Loading…</p>}
      {status === 'error' && <p role="alert">Couldn't load tasks: {loadError}. Reload the page to try again.</p>}

      {status === 'ready' && (
        <ul className="tasks__list">
          {tasks.map((t) => (
            <TaskRow key={t.id} task={t} onUpdate={updateTask} onDelete={deleteTask} onResolve={resolveConflict} />
          ))}
        </ul>
      )}

      <DevPanel />
      <Toasts toasts={toasts} onRetry={retry} onDismiss={dismissToast} />
    </main>
  );
}

type RowProps = {
  task: TaskView;
  onUpdate: (id: string, patch: TaskPatch) => void;
  onDelete: (id: string) => void;
  onResolve: (id: string, choice: 'mine' | 'theirs') => void;
};

// selectTasks builds fresh TaskView objects on every state change, so compare by value:
// a change to one task re-renders only that row.
const sameRow = (a: RowProps, b: RowProps) =>
  a.task.id === b.task.id && a.task.title === b.task.title && a.task.done === b.task.done &&
  a.task.version === b.task.version && a.task.pending === b.task.pending && a.task.conflict === b.task.conflict &&
  a.onUpdate === b.onUpdate && a.onDelete === b.onDelete && a.onResolve === b.onResolve;

const TaskRow = memo(function TaskRow({ task, onUpdate, onDelete, onResolve }: RowProps) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const blocked = Boolean(task.conflict);

  const commit = () => {
    setEditing(false);
    if (title.trim() !== task.title) onUpdate(task.id, { title });
  };

  return (
    <li className={`task${task.pending ? ' task--pending' : ''}${blocked ? ' task--conflict' : ''}`}>
      <div className="task__main">
        <input
          type="checkbox"
          checked={task.done}
          disabled={blocked}
          onChange={() => onUpdate(task.id, { done: !task.done })}
          aria-label={`Mark "${task.title}" as ${task.done ? 'not done' : 'done'}`}
        />
        {editing ? (
          <input
            className="task__edit"
            autoFocus
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') { setTitle(task.title); setEditing(false); }
            }}
            aria-label="Edit title"
          />
        ) : (
          <button
            type="button"
            className={`task__title${task.done ? ' task__title--done' : ''}`}
            disabled={blocked}
            onClick={() => { setTitle(task.title); setEditing(true); }}
          >
            {task.title}
          </button>
        )}
        {task.pending && <span className="task__badge" aria-label="Saving">●</span>}
        <button type="button" className="task__icon" disabled={blocked} onClick={() => onDelete(task.id)} aria-label={`Delete "${task.title}"`}>✕</button>
        <button type="button" className="task__icon" title="Simulate another user editing this task" onClick={() => simulateRemoteEdit(task.id, { title: `${task.title} (edited remotely)` })}>⚡</button>
        <button type="button" className="task__icon" title="Simulate another user editing this task without a live event (forces a conflict on your next save)" onClick={() => simulateRemoteEdit(task.id, { done: !task.done }, false)}>👻</button>
        <button type="button" className="task__icon" title="Simulate another user deleting this task" onClick={() => simulateRemoteDelete(task.id)}>🗑</button>
      </div>
      {task.conflict && <ConflictBanner conflict={task.conflict} onResolve={(c) => onResolve(task.id, c)} />}
    </li>
  );
}, sameRow);

function ConflictBanner({ conflict, onResolve }: { conflict: Conflict; onResolve: (choice: 'mine' | 'theirs') => void }) {
  const { mutation, server } = conflict;
  const mine = mutation.kind === 'delete' ? 'Delete this task' : describePatch(mutation.patch);
  return (
    <div className="conflict" role="alert">
      <p><strong>Someone else changed this task.</strong></p>
      <dl>
        <dt>Your change</dt><dd>{mine}</dd>
        <dt>Their version</dt><dd>{server.title} · {server.done ? 'done' : 'not done'}</dd>
      </dl>
      <button type="button" onClick={() => onResolve('mine')}>Keep mine</button>
      <button type="button" onClick={() => onResolve('theirs')}>Take theirs</button>
    </div>
  );
}

function describePatch(p: TaskPatch): string {
  const parts: string[] = [];
  if (p.title !== undefined) parts.push(`title → "${p.title}"`);
  if (p.done !== undefined) parts.push(p.done ? 'mark done' : 'mark not done');
  return parts.join(', ');
}

function Toasts({ toasts, onRetry, onDismiss }: { toasts: Toast[]; onRetry: (id: string) => void; onDismiss: (id: string) => void }) {
  return (
    <div className="toasts" aria-live="assertive">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onRetry={onRetry} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onRetry, onDismiss }: { toast: Toast; onRetry: (id: string) => void; onDismiss: (id: string) => void }) {
  useEffect(() => {
    if (toast.retry) return; // actionable toasts stay until the user acts
    const timer = setTimeout(() => onDismiss(toast.id), 6000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);
  return (
    <div className="toast">
      <span>{toast.message}</span>
      {toast.retry && <button type="button" onClick={() => onRetry(toast.id)}>Retry</button>}
      <button type="button" onClick={() => onDismiss(toast.id)} aria-label="Dismiss">✕</button>
    </div>
  );
}

function DevPanel() {
  const [failureRate, setFailureRate] = useState(mockConfig.failureRate);
  const [lostRate, setLostRate] = useState(mockConfig.lostResponseRate);
  const [slow, setSlow] = useState(mockConfig.maxLatencyMs > 2000);
  return (
    <details className="dev">
      <summary>Network simulator</summary>
      <label>
        Request failure rate {Math.round(failureRate * 100)}%
        <input type="range" min={0} max={1} step={0.1} value={failureRate} onChange={(e) => { mockConfig.failureRate = Number(e.target.value); setFailureRate(mockConfig.failureRate); }} />
      </label>
      <label>
        Lost-response rate {Math.round(lostRate * 100)}%
        <input type="range" min={0} max={1} step={0.1} value={lostRate} onChange={(e) => { mockConfig.lostResponseRate = Number(e.target.value); setLostRate(mockConfig.lostResponseRate); }} />
      </label>
      <label>
        <input type="checkbox" checked={slow} onChange={(e) => { mockConfig.maxLatencyMs = e.target.checked ? 4000 : 900; setSlow(e.target.checked); }} />
        Slow network (up to 4 s)
      </label>
    </details>
  );
}
