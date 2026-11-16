import type { ButtonHTMLAttributes, AnchorHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cx } from '../lib/cx';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

interface Common {
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  iconRight?: IconName;
  /** Disables the control and announces busy state while an async action runs. */
  loading?: boolean;
  className?: string;
  children: ReactNode;
}

type AsButton = Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof Common> & { to?: undefined; href?: undefined };
type AsRoute = Common & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof Common | 'href'> & { to: string; href?: undefined };
type AsAnchor = Common & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof Common> & { href: string; to?: undefined };
export type ButtonProps = AsButton | AsRoute | AsAnchor;

// Primary fills are chosen per theme in globals.css so the label always clears 4.5:1.
const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-accent text-on-accent hover:bg-accent-hover hover:shadow-halo-hover active:shadow-halo-press disabled:bg-panel-alt disabled:text-ink-muted disabled:shadow-none',
  secondary:
    'border border-rule-strong text-ink hover:border-accent-ink hover:shadow-halo-hover active:shadow-halo-press disabled:text-ink-muted disabled:shadow-none disabled:hover:border-rule-strong',
  ghost:
    'text-accent-ink hover:bg-panel-alt hover:shadow-halo-hover active:shadow-halo-press disabled:text-ink-muted disabled:shadow-none disabled:hover:bg-transparent',
};

const SIZES: Record<Size, string> = {
  sm: 'min-h-9 px-3 text-sm',
  md: 'min-h-11 px-5 text-[0.9375rem]',
  lg: 'min-h-12 px-6 text-base',
};

export function Button(props: ButtonProps) {
  const { variant = 'primary', size = 'md', icon, iconRight, loading = false, className, children, ...rest } = props;

  const classes = cx(
    'inline-flex select-none items-center justify-center gap-2 rounded-sm font-semibold no-underline',
    'transition-[background-color,border-color,box-shadow,color] duration-300 ease-standard',
    'disabled:cursor-not-allowed aria-disabled:cursor-not-allowed',
    VARIANTS[variant],
    SIZES[size],
    className,
  );

  const content = (
    <>
      {loading ? (
        <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        icon && <Icon name={icon} />
      )}
      <span>{children}</span>
      {iconRight && !loading && <Icon name={iconRight} />}
    </>
  );

  if (rest.to !== undefined) {
    const { to, ...linkRest } = rest as AsRoute;
    return (
      <Link to={to} className={classes} {...linkRest}>
        {content}
      </Link>
    );
  }

  if (rest.href !== undefined) {
    const { href, ...anchorRest } = rest as AsAnchor;
    return (
      <a href={href} className={classes} {...anchorRest}>
        {content}
      </a>
    );
  }

  const { type = 'button', disabled, ...buttonRest } = rest as AsButton;
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={classes} {...buttonRest}>
      {content}
    </button>
  );
}
