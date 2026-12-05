import { Icon } from '../Icon';
import { cx } from '../../lib/cx';
import type { MeetingType } from './useBooking';

interface MeetingTypePickerProps {
  types: readonly MeetingType[];
  value: string | undefined;
  onChange: (id: string) => void;
}

/** Radio cards: arrow keys move between them natively, and the label is the whole card. */
export function MeetingTypePicker({ types, value, onChange }: MeetingTypePickerProps) {
  return (
    <fieldset>
      <legend className="sr-only">Type of call</legend>
      <div className="grid gap-3 md:grid-cols-3">
        {types.map((type) => {
          const selected = type.id === value;
          return (
            <label
              key={type.id}
              className={cx(
                'relative flex min-h-11 cursor-pointer flex-col rounded-lg border p-5 transition-[border-color,background-color,box-shadow] duration-200 ease-standard has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
                selected
                  ? 'border-accent bg-panel-alt shadow-halo-hover'
                  : 'border-rule bg-panel hover:border-rule-strong hover:bg-panel-alt',
              )}
            >
              <input
                type="radio"
                name="meeting-type"
                value={type.id}
                checked={selected}
                onChange={() => onChange(type.id)}
                className="sr-only"
              />
              <span className="flex items-start justify-between gap-3">
                <span className="text-lg font-semibold">{type.label}</span>
                <span
                  aria-hidden
                  className={cx(
                    'inline-flex size-6 shrink-0 items-center justify-center rounded-xs border',
                    selected ? 'border-accent bg-accent text-on-accent' : 'border-rule-strong text-transparent',
                  )}
                >
                  <Icon name="check" size={16} />
                </span>
              </span>
              <span className="mt-1 inline-flex items-center gap-1.5 font-mono text-sm text-ink-muted">
                <Icon name="clock" size={16} />
                {type.minutes} min
              </span>
              <span className="mt-3 text-ink-muted">{type.summary}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
