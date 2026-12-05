import { useEffect, useRef, useState } from 'react';

/** The rendered width of an element, kept current as it resizes. Used to draw an SVG at 1:1 so text never scales. */
export function useElementWidth<T extends HTMLElement>(fallback = 640) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = (w: number) => setWidth(Math.round(w) || fallback);
    read(el.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => read(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [fallback]);

  return [ref, width] as const;
}
