import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { Icon, isIconName, type IconName } from '../Icon';

/** Label over a large mono figure, like a gauge readout. */
export function Stat({
  label,
  value,
  note,
  tone = 'neutral',
  className,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  tone?: 'neutral' | 'accent' | 'success' | 'warn' | 'error';
  className?: string;
}) {
  const toneClass = { neutral: 'text-ink', accent: 'text-accent-ink', success: 'text-success-ink', warn: 'text-warn-ink', error: 'text-error-ink' }[tone];
  return (
    <div className={className}>
      <p className="spec-label">{label}</p>
      <p className={cx('mt-1 font-mono text-2xl font-medium tabular-nums', toneClass)}>{value}</p>
      {note && <p className="mt-1 text-sm text-ink-muted">{note}</p>}
    </div>
  );
}

/** Horizontal bar for a value against a maximum. The number is always shown alongside, never colour alone. */
export function Meter({ value, max, label, className }: { value: number; max: number; label: string; className?: string }) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cx('h-2 w-full overflow-hidden rounded-xs bg-mat', className)}
    >
      <div className="h-full bg-accent transition-[width] duration-500 ease-standard" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Icon in a square, used as the lead mark on cards. */
export function IconTile({ name, className }: { name: IconName | string; className?: string }) {
  return (
    <span aria-hidden className={cx('inline-flex size-10 shrink-0 items-center justify-center rounded-sm border border-rule-strong bg-panel-alt text-accent-ink', className)}>
      <Icon name={isIconName(name) ? name : 'layers'} size={24} />
    </span>
  );
}
