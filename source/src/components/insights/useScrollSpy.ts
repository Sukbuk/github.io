import { useEffect, useState } from 'react';
import { activeHeadingId } from '../../engine/learn/ui';

/** The id of the heading the reader has most recently scrolled past `offset` pixels from the top. */
export function useScrollSpy(ids: readonly string[], offset = 120): string | null {
  const [active, setActive] = useState<string | null>(ids[0] ?? null);
  const key = ids.join('|');

  useEffect(() => {
    if (!key) return;
    const list = key.split('|');
    let frame = 0;

    const read = () => {
      frame = 0;
      const tops = list.flatMap((id) => {
        const el = document.getElementById(id);
        return el ? [{ id, top: el.getBoundingClientRect().top }] : [];
      });
      setActive(activeHeadingId(tops, offset));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };

    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [key, offset]);

  return active;
}
