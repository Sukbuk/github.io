import type { SVGProps } from 'react';
import { GENERATED_PATHS } from './iconPaths.generated';
import { LEGACY_PATHS } from './iconPaths.legacy';

/**
 * Inline SVG icons (Lucide, ISC licence), 24px grid, stroke follows currentColor.
 * Two sizes, as in the reference system: 16 for inline and controls, 24 for actions.
 */

const PATHS: Record<string, readonly string[]> = { ...LEGACY_PATHS, ...GENERATED_PATHS };

export type IconName = keyof typeof LEGACY_PATHS | keyof typeof GENERATED_PATHS;

/** Narrows a manifest-supplied icon string; callers fall back to a default instead of crashing on a typo. */
export const isIconName = (name: string | undefined): name is IconName => Boolean(name && name in PATHS);

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name' | 'size'> {
  name: IconName;
  size?: 16 | 24;
  /** Provide only when the icon carries meaning on its own; otherwise it is hidden from AT. */
  label?: string;
}

export function Icon({ name, size = 16, label, className, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={size === 16 ? 2.25 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      {...rest}
    >
      {PATHS[name].map((d) => {
        if (d.startsWith('circle:')) {
          const [cx, cy, r] = d.slice(7).split(',');
          return <circle key={d} cx={cx} cy={cy} r={r} />;
        }
        if (d.startsWith('rect:')) {
          const [x, y, w, h, rx] = d.slice(5).split(',');
          return <rect key={d} x={x} y={y} width={w} height={h} rx={rx} />;
        }
        return <path key={d} d={d} />;
      })}
    </svg>
  );
}
