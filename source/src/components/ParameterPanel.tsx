import { useId, useState } from 'react';
import type { FacetKey } from '../lib/facets';
import type { FacetOption } from '../hooks/useConfigurator';
import { cx } from '../lib/cx';
import { Button } from './Button';
import { Icon } from './Icon';
import { Panel } from './Panel';

interface Facet {
  key: FacetKey;
  label: string;
  options: FacetOption[];
}

interface ParameterPanelProps {
  facets: Facet[];
  activeCount: number;
  onToggle: (key: FacetKey, value: string) => void;
  onReset: () => void;
  className?: string;
}

/** 296px sidebar of facet checkboxes, the same width as the reference configurator's parameter panel. */
export function ParameterPanel({ facets, activeCount, onToggle, onReset, className }: ParameterPanelProps) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();

  return (
    <Panel as="aside" aria-label="Parameters" className={cx('p-0', className)}>
      {/* Below lg the panel collapses behind a button that reports how many parameters are set. */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={bodyId}
        className="flex min-h-11 w-full items-center justify-between gap-3 px-5 py-3 text-left lg:hidden"
      >
        <span className="flex items-center gap-2 font-semibold">
          <Icon name="sliders" />
          Parameters
        </span>
        <span className="spec-label">{activeCount} set</span>
      </button>

      <div id={bodyId} className={cx('px-5 pb-5 pt-1 lg:block lg:pt-5', open ? 'block' : 'hidden')}>
        <p className="spec-label mb-4 hidden lg:block">Parameters</p>

        <div className="space-y-6">
          {facets.map((facet) => (
            <fieldset key={facet.key} className="min-w-0">
              <legend className="spec-label mb-1">{facet.label}</legend>
              <ul>
                {facet.options.map((opt) => {
                  const unavailable = opt.count === 0 && !opt.checked;
                  return (
                    <li key={opt.value}>
                      <label
                        className={cx(
                          'flex min-h-11 items-center gap-3 rounded-sm px-1 text-sm transition-colors duration-300 ease-standard',
                          unavailable ? 'cursor-not-allowed text-ink-muted' : 'cursor-pointer hover:bg-panel-alt',
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={opt.checked}
                          disabled={unavailable}
                          onChange={() => onToggle(facet.key, opt.value)}
                          className="size-4 shrink-0 cursor-[inherit] rounded-xs accent-[var(--accent)]"
                        />
                        <span className="flex-1">{opt.value}</span>
                        <span className="spec-value text-ink-muted" aria-label={`${opt.count} results`}>
                          {opt.count}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-rule pt-4">
          <span className="spec-label">{activeCount} {activeCount === 1 ? 'parameter' : 'parameters'} set</span>
          <Button variant="ghost" size="sm" icon="reset" onClick={onReset} disabled={activeCount === 0}>
            Reset
          </Button>
        </div>
      </div>
    </Panel>
  );
}
