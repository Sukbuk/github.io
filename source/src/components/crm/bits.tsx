import { useId, type ReactNode } from 'react';
import { cx } from '../../lib/cx';
import type { Stage } from '../../content/schema';
import type { LeadBand } from '../../engine/leads/types';
import { Icon, type IconName } from '../Icon';

export function BandChip({ band, score, className }: { band: LeadBand; score?: number; className?: string }) {
  const style: Record<LeadBand, { icon: IconName; tone: string; label: string }> = {
    hot: { icon: 'flame', tone: 'border-warn-ink text-warn-ink', label: 'Hot' },
    warm: { icon: 'trending-up', tone: 'border-accent text-accent-ink', label: 'Warm' },
    cold: { icon: 'minus', tone: 'border-rule text-ink-muted', label: 'Cold' },
  };
  const s = style[band];
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-xs font-medium leading-5', s.tone, className)}>
      <Icon name={s.icon} />
      {s.label}
      {score !== undefined && <span className="tabular-nums">{score}</span>}
    </span>
  );
}

export function StageChip({ stage, className }: { stage: Pick<Stage, 'label' | 'kind'> | undefined; className?: string }) {
  const kind = stage?.kind ?? 'open';
  const tone =
    kind === 'won' ? 'border-success-ink text-success-ink' : kind === 'lost' ? 'border-error-ink text-error-ink' : 'border-rule-strong text-ink';
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-xs font-medium leading-5', tone, className)}>
      {kind === 'won' && <Icon name="check" />}
      {kind === 'lost' && <Icon name="x" />}
      {stage?.label ?? 'Unknown'}
    </span>
  );
}

export function Flag({ tone, icon, children }: { tone: 'warn' | 'error'; icon: IconName; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono text-xs font-medium leading-5',
        tone === 'error' ? 'bg-error/10 text-error-ink' : 'bg-warn/15 text-warn-ink',
      )}
    >
      <Icon name={icon} />
      {children}
    </span>
  );
}

const CONTROL =
  'block min-h-11 w-full rounded-sm border bg-panel px-3 py-2 text-[0.9375rem] text-ink transition-[border-color] duration-100 focus:border-accent-ink disabled:cursor-not-allowed disabled:bg-panel-alt disabled:text-ink-muted';

export interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  error,
  hideLabel = false,
  required,
  disabled,
  className,
  id: idProp,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly Option[];
  hint?: string;
  error?: string;
  hideLabel?: boolean;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
}) {
  const auto = useId();
  const id = idProp ?? auto;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1.5 block text-sm font-medium text-ink'}>
        {label}
        {required && !hideLabel && <span className="ml-1 font-normal text-ink-muted">(required)</span>}
      </label>
      <select
        id={id}
        value={value}
        required={required}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        className={cx(CONTROL, error ? 'border-error-ink' : 'border-rule-strong')}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 flex items-start gap-1.5 text-sm text-error-ink">
          <Icon name="alert" className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function PageTitle({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-5">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-prose text-sm text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  title,
  subtitle,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cx('min-w-0 rounded-lg border border-rule bg-panel', className)}>
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-rule px-4 py-3">
        <div className="min-w-0">
          <h2 id={id} className="text-base font-semibold leading-snug">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className={cx('p-4', bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  actions,
  className,
}: {
  icon: IconName;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('rounded-lg border border-dashed border-rule-strong bg-panel px-5 py-10 text-center', className)}>
      <span aria-hidden className="mx-auto inline-flex size-12 items-center justify-center rounded-sm border border-rule-strong bg-panel-alt text-accent-ink">
        <Icon name={icon} size={24} />
      </span>
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      {children && <div className="mx-auto mt-2 max-w-prose text-sm text-ink-muted">{children}</div>}
      {actions && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  );
}

export function Callout({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: 'info' | 'warn' | 'error' | 'success';
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const style = {
    info: { box: 'border-rule-strong bg-panel-alt', icon: 'info', ink: 'text-icon' },
    warn: { box: 'border-warn-ink bg-warn/10', icon: 'warning', ink: 'text-warn-ink' },
    error: { box: 'border-error-ink bg-error/10', icon: 'alert', ink: 'text-error-ink' },
    success: { box: 'border-success-ink bg-success/10', icon: 'circle-check', ink: 'text-success-ink' },
  } as const;
  const s = style[tone];
  return (
    <div className={cx('flex items-start gap-3 rounded-sm border px-3 py-2.5 text-sm', s.box, className)}>
      <Icon name={s.icon} className={cx('mt-0.5 shrink-0', s.ink)} />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? 'mt-0.5' : undefined}>{children}</div>
      </div>
    </div>
  );
}

export function ToggleGroup<V extends string>({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: V;
  onChange: (value: V) => void;
  options: readonly { value: V; label: string; icon?: IconName }[];
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cx('inline-flex overflow-hidden rounded-sm border border-rule-strong', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'inline-flex min-h-11 items-center gap-1.5 px-3 text-sm font-medium transition-colors duration-150 not-first:border-l not-first:border-rule-strong',
            o.value === value ? 'bg-accent text-on-accent' : 'bg-panel text-ink hover:bg-panel-alt',
          )}
        >
          {o.icon && <Icon name={o.icon} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function IconButton({
  icon,
  label,
  onClick,
  disabled,
  className,
  flip = false,
  title,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  /** Mirrors the icon, for redo from undo. */
  flip?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={title ?? label}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-ink transition-colors duration-150 hover:bg-panel-alt disabled:cursor-not-allowed disabled:text-ink-muted disabled:hover:bg-transparent',
        className,
      )}
    >
      <Icon name={icon} className={flip ? '-scale-x-100' : undefined} />
    </button>
  );
}

/** A small label over a value, for key figures inside cards and drawers. */
export function Figure({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="spec-label">{label}</dt>
      <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums text-ink">{children}</dd>
    </div>
  );
}

export function DataTable({
  caption,
  head,
  rows,
  className,
}: {
  caption: string;
  head: readonly string[];
  rows: readonly (readonly (string | number)[])[];
  className?: string;
}) {
  return (
    <div className={cx('overflow-x-auto scroll-thin', className)}>
      <table className="w-full min-w-[20rem] border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-rule-strong text-left">
            {head.map((h, i) => (
              <th key={h} scope="col" className={cx('spec-label py-2 pr-3 font-medium', i > 0 && 'text-right')}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className="border-b border-rule last:border-b-0">
              {row.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="py-2 pr-3 text-left font-medium">
                    {cell}
                  </th>
                ) : (
                  <td key={i} className="py-2 pr-3 text-right font-mono tabular-nums">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A native radio group drawn as equal-width chips, so short choice sets fit a phone without scrolling. */
export function ChoiceChips<V extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  className,
}: {
  legend: string;
  name: string;
  value: V;
  onChange: (value: V) => void;
  options: readonly { value: V; label: string; icon?: IconName }[];
  className?: string;
}) {
  return (
    <fieldset className={className}>
      <legend className="mb-1.5 text-sm font-medium text-ink">{legend}</legend>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <label key={o.value} className="relative block">
            <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} className="peer sr-only" />
            <span className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-rule-strong bg-panel px-2 text-sm font-medium transition-colors duration-150 hover:bg-panel-alt peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
              {o.icon && <Icon name={o.icon} />}
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
