import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import * as api from './api';
import type { TaskPatch } from './api';
import { executeMutation, initialState, reducer, selectRunnable, selectTasks } from './taskStore';

const newId = () => crypto.randomUUID();

export function useTasks() {
  const [state, dispatch] = useReducer(reducer, initialState);
  // Guards against starting the same mutation twice: StrictMode double-runs effects, and
  // the effect can re-run before React commits the 'started' status.
  const startedRef = useRef(new Set<string>());

  // Initial load + live updates.
  useEffect(() => {
    const controller = new AbortController();
    api.listTasks(controller.signal).then(
      (tasks) => dispatch({ type: 'loaded', tasks }),
      (err: unknown) => {
        if (!controller.signal.aborted) dispatch({ type: 'loadFailed', message: err instanceof Error ? err.message : String(err) });
      },
    );
    const unsubscribe = api.subscribe((e) =>
      dispatch(e.type === 'upsert' ? { type: 'remoteUpsert', task: e.task } : { type: 'remoteDelete', id: e.id, toastId: newId() }),
    );
    return () => {
      controller.abort();
      unsubscribe();
    };
  }, []);

  // Queue runner: start each entity's head-of-line mutation.
  const runnable = useMemo(() => selectRunnable(state), [state]);
  useEffect(() => {
    for (const m of runnable) {
      if (startedRef.current.has(m.id)) continue;
      startedRef.current.add(m.id);
      dispatch({ type: 'started', mutationId: m.id });
      void executeMutation(m, api, newId).then((action) => {
        startedRef.current.delete(m.id); // a retry re-enqueues the same id
        dispatch(action);                // after unmount this is a no-op in React 18+
      });
    }
  }, [runnable]);

  const tasks = useMemo(() => selectTasks(state), [state]);

  const addTask = useCallback((title: string) => {
    dispatch({ type: 'enqueue', mutation: { id: newId(), entityId: newId(), kind: 'create', fields: { title, done: false } } });
  }, []);
  const updateTask = useCallback((id: string, patch: TaskPatch) => {
    dispatch({ type: 'enqueue', mutation: { id: newId(), entityId: id, kind: 'update', patch } });
  }, []);
  const deleteTask = useCallback((id: string) => {
    dispatch({ type: 'enqueue', mutation: { id: newId(), entityId: id, kind: 'delete' } });
  }, []);
  const resolveConflict = useCallback((id: string, choice: 'mine' | 'theirs') => {
    dispatch({ type: 'resolveConflict', entityId: id, choice, newMutationId: newId() });
  }, []);
  const retry = useCallback((toastId: string) => dispatch({ type: 'retry', toastId }), []);
  const dismissToast = useCallback((toastId: string) => dispatch({ type: 'dismissToast', toastId }), []);

  return {
    status: state.status,
    loadError: state.loadError,
    tasks,
    toasts: state.toasts,
    pendingCount: state.queue.length,
    addTask,
    updateTask,
    deleteTask,
    resolveConflict,
    retry,
    dismissToast,
  };
}
