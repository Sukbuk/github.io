import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';

/** Blueprint-backed page header. One per page; renders the <h1>. */
export function PageHero({
  eyebrow,
  title,
  lede,
  actions,
  aside,
  compact = false,
}: {
  eyebrow?: string;
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
  aside?: ReactNode;
  compact?: boolean;
}) {
  return (
    <section className="relative overflow-hidden border-b border-rule">
      <div aria-hidden className="bg-blueprint absolute inset-0 [mask-image:linear-gradient(to_bottom,black_35%,transparent)]" />
      <div className={cx('container-base relative grid gap-10', compact ? 'py-12 md:py-14' : 'py-16 md:py-20', aside ? 'lg:grid-cols-[1.3fr_1fr] lg:items-center' : '')}>
        <div>
          {eyebrow && <p className="spec-label mb-3">{eyebrow}</p>}
          <h1>{title}</h1>
          {lede && <p className="mt-4 max-w-2xl text-lg text-ink-muted">{lede}</p>}
          {actions && <div className="mt-8 flex flex-wrap gap-3">{actions}</div>}
        </div>
        {aside}
      </div>
    </section>
  );
}

/** Section heading with an optional eyebrow, lede and trailing action. `id` labels the section. */
export function SectionHead({
  id,
  eyebrow,
  title,
  lede,
  action,
  className,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  lede?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('mb-8 flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="max-w-2xl">
        {eyebrow && <p className="spec-label mb-3">{eyebrow}</p>}
        <h2 id={id}>{title}</h2>
        {lede && <p className="mt-3 text-ink-muted">{lede}</p>}
      </div>
      {action}
    </div>
  );
}
