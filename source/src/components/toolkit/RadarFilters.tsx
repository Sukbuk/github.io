import type { Radar } from '../../content/schema';
import { cx } from '../../lib/cx';
import { Button } from '../Button';
import { Icon } from '../Icon';

interface RadarFiltersProps {
  radar: Radar;
  quadrant: string | null;
  ring: string | null;
  query: string;
  shown: number;
  onQuadrant: (id: string | null) => void;
  onRing: (id: string | null) => void;
  onQuery: (query: string) => void;
  onReset: () => void;
}

function ToggleChip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'inline-flex min-h-11 items-center rounded-sm border px-3 text-sm font-medium transition-colors duration-200 ease-standard',
        pressed
          ? 'border-accent bg-accent text-on-accent'
          : 'border-rule-strong bg-panel text-ink hover:bg-panel-alt',
      )}
    >
      {children}
    </button>
  );
}

export function RadarFilters({ radar, quadrant, ring, query, shown, onQuadrant, onRing, onQuery, onReset }: RadarFiltersProps) {
  const total = radar.items.length;
  const filtered = Boolean(quadrant || ring || query);

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <label htmlFor="radar-search" className="spec-label mb-2 block">
            Search
          </label>
          <div className="relative">
            <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              id="radar-search"
              type="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Name, topic or reason"
              autoComplete="off"
              className="block min-h-11 w-full rounded-sm border border-rule-strong bg-panel py-2 pl-10 pr-3 text-[0.9375rem] text-ink placeholder:text-ink-muted focus:border-accent-ink"
            />
          </div>
        </div>
        <p role="status" aria-live="polite" className="font-mono text-sm text-ink-muted lg:pb-3">
          Showing <span className="text-ink">{shown}</span> of {total}
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <fieldset>
          <legend className="spec-label mb-2">Quadrant</legend>
          <div className="flex flex-wrap gap-2">
            <ToggleChip pressed={quadrant === null} onClick={() => onQuadrant(null)}>
              All
            </ToggleChip>
            {radar.quadrants.map((q) => (
              <ToggleChip key={q.id} pressed={quadrant === q.id} onClick={() => onQuadrant(quadrant === q.id ? null : q.id)}>
                {q.label}
              </ToggleChip>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="spec-label mb-2">Ring</legend>
          <div className="flex flex-wrap gap-2">
            <ToggleChip pressed={ring === null} onClick={() => onRing(null)}>
              All
            </ToggleChip>
            {radar.rings.map((r) => (
              <ToggleChip key={r.id} pressed={ring === r.id} onClick={() => onRing(ring === r.id ? null : r.id)}>
                {r.label}
              </ToggleChip>
            ))}
          </div>
        </fieldset>
      </div>

      {filtered && (
        <Button variant="ghost" icon="reset" onClick={onReset}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
