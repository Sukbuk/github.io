import type { MouseEvent } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { Heading } from '../../engine/learn/ui';
import { cx } from '../../lib/cx';
import { useScrollSpy } from './useScrollSpy';

/** Sticky "on this page" list for large screens. Links scroll to the section and move focus there. */
export function TableOfContents({ headings }: { headings: Heading[] }) {
  const reduced = useReducedMotion();
  const active = useScrollSpy(
    headings.map((h) => h.id),
    120,
  );
  if (headings.length === 0) return null;

  const go = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  };

  return (
    <nav aria-label="On this page" className="sticky top-24 hidden lg:block">
      <p className="spec-label">On this page</p>
      <ol className="mt-3 border-l border-rule">
        {headings.map((h) => (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              onClick={(e) => go(e, h.id)}
              aria-current={h.id === active ? 'location' : undefined}
              className={cx(
                '-ml-px block border-l-2 py-2 pl-4 text-sm transition-colors duration-200 ease-standard',
                h.id === active
                  ? 'border-accent font-medium text-ink'
                  : 'border-transparent text-ink-muted hover:border-rule-strong hover:text-ink',
              )}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
