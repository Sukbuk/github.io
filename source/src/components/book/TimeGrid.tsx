import { groupByPart, type DayCell, type SlotView } from '../../engine/scheduling/ui';
import type { Slot } from '../../engine/scheduling';
import { cx } from '../../lib/cx';

interface TimeGridProps {
  views: readonly SlotView[];
  day: DayCell | undefined;
  value: Slot | undefined;
  onChange: (slot: Slot) => void;
}

/** Times for the chosen day, grouped by part of the visitor's day, each showing both the visitor's and the business's clock. */
export function TimeGrid({ views, day, value, onChange }: TimeGridProps) {
  if (!day) {
    return (
      <p role="status" className="rounded-sm border border-rule bg-panel-alt p-4 text-ink-muted">
        No times are open in this window. Try emailing instead.
      </p>
    );
  }

  const groups = groupByPart(views);

  return (
    <fieldset>
      <legend className="spec-label mb-2">Times on {day.label}</legend>
      <p role="status" aria-live="polite" className="mb-4 text-sm text-ink-muted">
        {views.length} {views.length === 1 ? 'time' : 'times'} open on {day.label}, shown in your time zone first.
      </p>
      <div className="space-y-5">
        {groups.map((group) => (
          <div key={group.part}>
            <p className="mb-2 text-sm font-semibold">{group.label}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              {group.views.map((view) => {
                const selected = view.slot.start === value?.start;
                return (
                  <label
                    key={view.slot.start}
                    className={cx(
                      'relative flex min-h-11 cursor-pointer flex-col justify-center rounded-sm border px-3 py-2.5 transition-colors duration-200 ease-standard has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
                      selected
                        ? 'border-accent bg-accent text-on-accent'
                        : 'border-rule-strong bg-panel hover:bg-panel-alt',
                    )}
                  >
                    <input
                      type="radio"
                      name="slot"
                      value={view.slot.start}
                      checked={selected}
                      onChange={() => onChange(view.slot)}
                      aria-label={view.aria}
                      className="sr-only"
                    />
                    <span aria-hidden className="font-mono text-lg font-medium tabular-nums leading-6">
                      {view.visitorTime}
                      <span className="ml-1.5 text-xs font-normal opacity-80">{view.visitorZone}</span>
                    </span>
                    {!view.sameClock && (
                      <span aria-hidden className={cx('font-mono text-xs', selected ? 'opacity-90' : 'text-ink-muted')}>
                        {view.businessDayDiffers ? `${view.businessDay.split(',')[0]} ` : ''}
                        {view.businessTime} {view.businessZone}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
