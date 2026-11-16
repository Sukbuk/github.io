import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cx } from '../lib/cx';
import { Icon } from './Icon';

interface CommonProps {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
}
type InputProps = CommonProps & { multiline?: false } & Omit<InputHTMLAttributes<HTMLInputElement>, keyof CommonProps>;
type TextareaProps = CommonProps & { multiline: true } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, keyof CommonProps>;
export type FieldProps = InputProps | TextareaProps;

const CONTROL =
  'peer block w-full rounded-sm border bg-panel px-3 py-2.5 text-[0.9375rem] text-ink placeholder:text-ink-muted ' +
  'transition-[border-color] duration-100 focus:border-accent-ink disabled:cursor-not-allowed disabled:bg-panel-alt';

export function Field(props: FieldProps) {
  const { label, hint, error, className, multiline, id: idProp, required, ...rest } = props;
  const autoId = useId();
  const id = idProp ?? autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  const shared = {
    id,
    required,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
    className: cx(CONTROL, error ? 'border-error-ink' : 'border-rule-strong'),
  };

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {required && <span className="ml-1 font-normal text-ink-muted">(required)</span>}
      </label>

      {/* The halo is an extra hover/focus cue; the global focus ring remains the accessible indicator. */}
      <div className="group relative">
        {multiline ? (
          <textarea rows={5} {...shared} {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)} />
        ) : (
          <input {...shared} {...(rest as InputHTMLAttributes<HTMLInputElement>)} />
        )}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -bottom-px h-0 rounded-b-sm bg-rule-strong/40 transition-[height] duration-100 group-hover:h-1 peer-focus:h-1 peer-focus:bg-accent/40"
        />
      </div>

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
