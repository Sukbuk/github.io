import type { RefObject } from 'react';
import { m, useScroll } from 'framer-motion';

/** Thin bar under the header showing how far through the article the reader is. Bound directly to scroll, so there is no easing to turn off. */
export function ReadingProgress({ target }: { target: RefObject<HTMLElement | null> }) {
  const { scrollYProgress } = useScroll({ target, offset: ['start 80%', 'end 40%'] });
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-14 z-30 h-0.5 bg-rule">
      <m.div className="h-full origin-left bg-accent" style={{ scaleX: scrollYProgress }} />
    </div>
  );
}
