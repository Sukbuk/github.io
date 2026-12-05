/** Generic undo/redo over immutable snapshots; snapshots share structure, so keeping 50 of them is cheap. */

export interface History<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createHistory<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}

/** Records `next` as the new present and clears redo. Returns `h` itself when `next` is the present. */
export function commit<T>(h: History<T>, next: T, limit = 50): History<T> {
  if (next === h.present) return h;
  const past = limit > 0 ? [...h.past, h.present].slice(-limit) : [];
  return { past, present: next, future: [] };
}

export function undo<T>(h: History<T>): History<T> {
  if (!h.past.length) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
}

export function redo<T>(h: History<T>): History<T> {
  if (!h.future.length) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}

export const canUndo = <T>(h: History<T>): boolean => h.past.length > 0;
export const canRedo = <T>(h: History<T>): boolean => h.future.length > 0;
