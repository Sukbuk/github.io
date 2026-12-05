import { useId } from 'react';
import { cx } from '../../lib/cx';

interface Option<V extends string> {
  value: V;
  label: string;
  hint?: string;
}

interface SegmentedProps<V extends string> {
  label: string;
  value: V;
  onChange: (value: V) => void;
  options: readonly Option<V>[];
  /** Stack options vertically on narrow screens. */
  wrap?: boolean;
  className?: string;
}

/** A single-choice control built from native radios, so arrow keys, labels and form semantics just work. */
export function Segmented<V extends string>({ label, value, onChange, options, wrap = false, className }: SegmentedProps<V>) {
  const name = useId();
  return (
    <fieldset className={className}>
      <legend className="spec-label mb-2">{label}</legend>
      <div className={cx('grid gap-px overflow-hidden rounded-sm border border-rule-strong bg-rule-strong', wrap ? 'sm:grid-flow-col' : 'grid-flow-col')}>
        {options.map((o) => (
          <label
            key={o.value}
            className="relative flex min-h-11 cursor-pointer flex-col justify-center bg-panel px-3 py-2 text-sm transition-colors duration-300 ease-standard hover:bg-panel-alt has-[:checked]:bg-accent has-[:checked]:text-on-accent has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-focus"
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={o.value === value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            <span className="font-semibold">{o.label}</span>
            {o.hint && <span className="text-xs opacity-80">{o.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
