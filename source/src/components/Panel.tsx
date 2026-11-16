import type { ComponentPropsWithoutRef, ElementType } from 'react';
import { cx } from '../lib/cx';

interface PanelProps extends ComponentPropsWithoutRef<'div'> {
  /** `base` sits on the canvas; `alt` is a recessed well inside another panel. */
  tone?: 'base' | 'alt';
  /** Hover feedback is a spread-only halo, so nothing moves or reflows. */
  interactive?: boolean;
  as?: ElementType;
}

export function Panel({ tone = 'base', interactive = false, as: Tag = 'div', className, ...rest }: PanelProps) {
  return (
    <Tag
      className={cx(
        'rounded-lg border border-rule p-6 transition-[border-color,box-shadow] duration-300 ease-standard',
        tone === 'base' ? 'bg-panel' : 'bg-panel-alt',
        interactive && 'hover:border-rule-strong hover:shadow-halo-hover',
        className,
      )}
      {...rest}
    />
  );
}
