import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { DayCell } from '../../engine/scheduling/ui';
import { cx } from '../../lib/cx';
import { Icon } from '../Icon';

interface DayStripProps {
  cells: readonly DayCell[];
  value: string | undefined;
  onChange: (day: string) => void;
}

/** One radio per calendar day. Days with no times are disabled, so a weekend, blackout date or too-soon day cannot be chosen. */
export function DayStrip({ cells, value, onChange }: DayStripProps) {
  const reduced = useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);
  const behavior = reduced ? 'auto' : 'smooth';

  useEffect(() => {
    const box = scroller.current;
    const picked = value ? box?.querySelector<HTMLElement>(`[data-day="${value}"]`) : null;
    if (!box || !picked) return;
    const left = picked.offsetLeft - box.clientWidth / 2 + picked.offsetWidth / 2;
    box.scrollTo({ left: Math.max(0, left), behavior: 'auto' });
  }, [value]);

  const page = (direction: 1 | -1) => {
    const box = scroller.current;
    box?.scrollBy({ left: direction * box.clientWidth * 0.8, behavior });
  };

  return (
    <fieldset>
      <legend className="spec-label mb-2">Day</legend>
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => page(-1)}
          aria-label="Show earlier days"
          className="hidden size-11 shrink-0 items-center justify-center self-center rounded-sm border border-rule-strong bg-panel hover:bg-panel-alt sm:inline-flex"
        >
          <Icon name="chevron-left" size={24} />
        </button>

        <div ref={scroller} className="scroll-thin -mx-1 flex min-w-0 flex-1 snap-x gap-2 overflow-x-auto px-1 pb-2">
          {cells.map((cell) => {
            const selected = cell.day === value;
            const count = cell.slots.length;
            return (
              <label
                key={cell.day}
                data-day={cell.day}
                className={cx(
                  'relative flex min-h-11 w-[4.75rem] shrink-0 snap-start flex-col items-center rounded-sm border px-2 py-3 text-center transition-colors duration-200 ease-standard has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
                  cell.available
                    ? selected
                      ? 'cursor-pointer border-accent bg-accent text-on-accent'
                      : 'cursor-pointer border-rule-strong bg-panel hover:bg-panel-alt'
                    : 'cursor-not-allowed border-rule bg-mat text-ink-muted opacity-60',
                )}
              >
                <input
                  type="radio"
                  name="day"
                  value={cell.day}
                  checked={selected}
                  disabled={!cell.available}
                  onChange={() => onChange(cell.day)}
                  aria-label={`${cell.label}, ${cell.available ? `${count} ${count === 1 ? 'time' : 'times'}` : 'no times available'}`}
                  className="sr-only"
                />
                <span aria-hidden className="text-xs font-medium uppercase tracking-wide">
                  {cell.weekday}
                </span>
                <span aria-hidden className="font-mono text-2xl font-medium leading-8 tabular-nums">
                  {cell.dayOfMonth}
                </span>
                <span aria-hidden className="text-xs">
                  {cell.month}
                </span>
                <span aria-hidden className={cx('mt-1 font-mono text-[0.6875rem]', selected ? 'opacity-90' : 'text-ink-muted')}>
                  {cell.available ? `${count} ${count === 1 ? 'time' : 'times'}` : 'none'}
                </span>
              </label>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => page(1)}
          aria-label="Show later days"
          className="hidden size-11 shrink-0 items-center justify-center self-center rounded-sm border border-rule-strong bg-panel hover:bg-panel-alt sm:inline-flex"
        >
          <Icon name="chevron-right" size={24} />
        </button>
      </div>
    </fieldset>
  );
}
