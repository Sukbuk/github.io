import { canRedo, canUndo, commit, createHistory, redo, undo } from '../../../source/src/engine/crm';

describe('history', () => {
  it('starts with nothing to undo or redo', () => {
    const h = createHistory('a');
    expect(h).toEqual({ past: [], present: 'a', future: [] });
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(false);
    expect(undo(h)).toBe(h);
    expect(redo(h)).toBe(h);
  });

  it('commits, undoes and redoes in order', () => {
    let h = createHistory(1);
    h = commit(h, 2);
    h = commit(h, 3);
    expect(h).toEqual({ past: [1, 2], present: 3, future: [] });

    h = undo(h);
    expect(h).toEqual({ past: [1], present: 2, future: [3] });
    expect(canRedo(h)).toBe(true);
    h = undo(h);
    expect(h.present).toBe(1);
    expect(canUndo(h)).toBe(false);

    h = redo(redo(h));
    expect(h).toEqual({ past: [1, 2], present: 3, future: [] });
  });

  it('ignores a commit of the current value (same reference)', () => {
    const state = { n: 1 };
    const h = createHistory(state);
    expect(commit(h, state)).toBe(h);
    expect(commit(h, { n: 1 })).not.toBe(h);
  });

  it('drops redo history when a new change is committed after an undo', () => {
    let h = commit(commit(createHistory(1), 2), 3);
    h = undo(h);
    h = commit(h, 9);
    expect(h).toEqual({ past: [1, 2], present: 9, future: [] });
    expect(canRedo(h)).toBe(false);
  });

  it('keeps at most `limit` past entries, discarding the oldest', () => {
    let h = createHistory(0);
    for (let i = 1; i <= 5; i++) h = commit(h, i, 3);
    expect(h.past).toEqual([2, 3, 4]);
    expect(h.present).toBe(5);
    for (let i = 0; i < 10; i++) h = undo(h);
    expect(h.present).toBe(2);
  });

  it('defaults to 50 entries and supports a zero limit', () => {
    let h = createHistory(0);
    for (let i = 1; i <= 60; i++) h = commit(h, i);
    expect(h.past).toHaveLength(50);
    expect(h.past[0]).toBe(10);

    const none = commit(createHistory(0), 1, 0);
    expect(none).toEqual({ past: [], present: 1, future: [] });
  });

  it('never mutates the history it was given', () => {
    const h = Object.freeze({ past: Object.freeze([1]) as number[], present: 2, future: Object.freeze([3]) as number[] });
    expect(() => {
      commit(h, 4);
      undo(h);
      redo(h);
    }).not.toThrow();
    expect(h).toEqual({ past: [1], present: 2, future: [3] });
  });
});
