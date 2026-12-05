import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/**
 * Eases a displayed number toward `target`. Returns the target at once for visitors who prefer reduced
 * motion, and on the first render, so nothing animates on load and there is never a stale first paint.
 */
export function useCountUp(target: number, duration = 450): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(target);
  const current = useRef(target);

  useEffect(() => {
    if (reduced || !Number.isFinite(target)) {
      current.current = target;
      return;
    }
    const start = performance.now();
    const origin = current.current;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      current.current = origin + (target - origin) * easeOut(t);
      setShown(current.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduced]);

  return reduced || !Number.isFinite(target) ? target : shown;
}

/** Lags `value` until it has stopped changing for `delay` ms, so a live region announces the settled result once. */
export function useSettled<T>(value: T, delay = 700): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return settled;
}
