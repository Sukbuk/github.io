import { content } from '../content';
import { cx } from '../lib/cx';
import { features } from '../engine/react/instances';

const TONE = {
  open: 'bg-success',
  limited: 'bg-warn',
  waitlist: 'bg-warn',
} as const;

/** Availability from the manifest. Honest signal: the label and date come from engine.json, not from code. */
export function CapacityBadge({ className }: { className?: string }) {
  if (!features.capacityBadge) return null;
  const { status, label, detail } = content.engine.capacity;
  return (
    <span title={detail} className={cx('inline-flex items-center gap-2 text-sm text-ink-muted', className)}>
      <span aria-hidden className={cx('dot-live', TONE[status])} />
      <span>{label}</span>
    </span>
  );
}
