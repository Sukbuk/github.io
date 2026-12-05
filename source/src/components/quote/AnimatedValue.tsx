import { cx } from '../../lib/cx';
import { useCountUp } from './useCountUp';

/**
 * A number that eases to its new value. The settled text is in the DOM for assistive tech and reserves
 * the final width, so the layout never shifts while the visible digits count.
 */
export function AnimatedValue({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const shown = useCountUp(value);
  const settled = format(value);
  return (
    <span className={cx('relative inline-block whitespace-nowrap tabular-nums', className)}>
      <span className="invisible">{settled}</span>
      <span aria-hidden className="absolute inset-y-0 left-0">{format(shown)}</span>
      <span className="sr-only">{settled}</span>
    </span>
  );
}
