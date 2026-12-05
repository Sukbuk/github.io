import { content } from '../../content';
import { cx } from '../../lib/cx';
import { Icon } from '../Icon';

/**
 * Honest status line for prices that the owner has not signed off yet. Renders nothing once the
 * pricing content is approved, so it can be placed beside every price without a conditional.
 */
export function ProposedNotice({ className }: { className?: string }) {
  if (content.pricing.status !== 'proposed') return null;
  return (
    <p className={cx('flex items-start gap-2 text-sm text-ink-muted', className)}>
      <Icon name="info" className="mt-0.5 shrink-0 text-icon" />
      <span>Proposed pricing, pending final confirmation</span>
    </p>
  );
}
