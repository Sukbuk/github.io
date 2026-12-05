import { useRef, type ReactNode } from 'react';
import { useInView } from 'framer-motion';
import { cx } from '../lib/cx';

/**
 * Fade-and-rise on first scroll into view. Reserve for below-the-fold blocks: one or two per screen.
 * Uses the standalone useInView hook plus CSS transitions, so it does not depend on the lazily loaded
 * animation chunk: if that chunk failed to load, content would still appear.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useInView(ref, { once: true, margin: '0px 0px -80px 0px' });

  return (
    <div
      ref={ref}
      className={cx(
        'transition-[opacity,translate] duration-500 ease-standard motion-reduce:transition-none',
        shown ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0 motion-reduce:translate-y-0',
        className,
      )}
    >
      {children}
    </div>
  );
}
