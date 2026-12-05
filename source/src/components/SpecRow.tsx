import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

/** Wrap rows in a <dl>. Label/value pairs read like a drawing's title block. */
export function SpecList({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cx('divide-y divide-rule', className)}>{children}</dl>;
}

interface SpecRowProps {
  label: string;
  children: ReactNode;
  /** Label above value. Use in narrow containers such as 296px sidebars. */
  stacked?: boolean;
  className?: string;
}

export function SpecRow({ label, children, stacked = false, className }: SpecRowProps) {
  return (
    <div className={cx('grid grid-cols-1 gap-x-4 gap-y-1 py-3', !stacked && 'sm:grid-cols-[9rem_1fr]', className)}>
      <dt className="spec-label pt-0.5">{label}</dt>
      <dd className="text-sm leading-relaxed text-ink">{children}</dd>
    </div>
  );
}
