import type { ReactNode } from 'react';
import { cx } from '../lib/cx';
import { categoricalColor } from '../lib/palette';

interface ChipProps {
  children: string | ReactNode;
  variant?: 'neutral' | 'accent' | 'muted';
  /** Key for a stable categorical swatch (e.g. the technology name). Decorative only. */
  swatch?: string;
  className?: string;
}

const VARIANTS = {
  neutral: 'border-rule-strong text-ink',
  accent: 'border-accent text-accent-ink',
  muted: 'border-rule text-ink-muted',
} as const;

export function Chip({ children, variant = 'neutral', swatch, className }: ChipProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-xs font-medium leading-5',
        VARIANTS[variant],
        className,
      )}
    >
      {swatch && (
        <span aria-hidden className="size-2 shrink-0 rounded-xs" style={{ backgroundColor: categoricalColor(swatch) }} />
      )}
      {children}
    </span>
  );
}
