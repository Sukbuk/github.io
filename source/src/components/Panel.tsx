import type { ComponentPropsWithoutRef, ElementType, PointerEvent } from 'react';
import { cx } from '../lib/cx';

interface PanelProps extends ComponentPropsWithoutRef<'div'> {
  /** `base` sits on the canvas; `alt` is a recessed well inside another panel. */
  tone?: 'base' | 'alt';
  /** Hover feedback is a spread-only halo, so nothing moves or reflows. */
  interactive?: boolean;
  /** Soft accent glow that follows the pointer. Decorative; pairs with `interactive`. */
  spotlight?: boolean;
  as?: ElementType;
}

export function Panel({ tone = 'base', interactive = false, spotlight = false, as: Tag = 'div', className, onPointerMove, ...rest }: PanelProps) {
  return (
    <Tag
      className={cx(
        'rounded-lg border border-rule p-6 transition-[border-color,box-shadow] duration-300 ease-standard',
        tone === 'base' ? 'bg-panel' : 'bg-panel-alt',
        interactive && 'relative hover:border-rule-strong hover:shadow-halo-hover',
        spotlight && 'spotlight',
        className,
      )}
      onPointerMove={
        spotlight
          ? (e: PointerEvent<HTMLDivElement>) => {
              const r = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
              e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
              onPointerMove?.(e);
            }
          : onPointerMove
      }
      {...rest}
    />
  );
}
