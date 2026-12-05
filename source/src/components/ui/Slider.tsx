import { useId, type CSSProperties } from 'react';
import { cx } from '../../lib/cx';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  /** How the value is shown beside the label, e.g. (n) => `${n} users`. */
  format?: (value: number) => string;
  hint?: string;
  className?: string;
}

export function Slider({ label, value, min, max, step = 1, onChange, format, hint, className }: SliderProps) {
  const id = useId();
  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100;
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-ink">{label}</label>
        <output htmlFor={id} className="font-mono text-sm font-medium text-accent-ink">{format ? format(value) : value}</output>
      </div>
      <input
        id={id}
        type="range"
        className={cx('range')}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--pct': `${pct}%` } as CSSProperties}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint && <p id={`${id}-hint`} className="-mt-1 text-sm text-ink-muted">{hint}</p>}
    </div>
  );
}
