import { useState } from 'react';
import { content } from '../content';
import { cx } from '../lib/cx';
import { Icon, isIconName } from './Icon';
import { Panel } from './Panel';
import { Tabs } from './Tabs';

/**
 * The delivery process as an explorer: pick a phase to see what happens, what you receive, what is
 * asked of you, and the sign-off that gates the next phase. The bar shows each phase's share of the effort.
 */
export function ProcessExplorer({ idPrefix = 'phase' }: { idPrefix?: string }) {
  const { phases } = content.process;
  const [id, setId] = useState(phases[0].id);
  const phase = phases.find((p) => p.id === id) ?? phases[0];

  return (
    <div>
      <div aria-hidden className="mb-4 flex gap-px overflow-hidden rounded-sm bg-rule-strong">
        {phases.map((p) => (
          <button
            key={p.id}
            type="button"
            tabIndex={-1}
            onClick={() => setId(p.id)}
            style={{ flexGrow: p.weight, flexBasis: 0 }}
            className={cx('h-2 transition-colors duration-300 ease-standard', p.id === phase.id ? 'bg-accent' : 'bg-mat hover:bg-accent/40')}
          />
        ))}
      </div>
      <div className="scroll-thin overflow-x-auto">
        <Tabs
          label="Delivery phases"
          idPrefix={idPrefix}
          value={phase.id}
          onChange={setId}
          tabs={phases.map((p) => ({ id: p.id, label: p.label }))}
          className="min-w-max"
        />
      </div>
      <Panel
        role="tabpanel"
        id={`${idPrefix}-panel-${phase.id}`}
        aria-labelledby={`${idPrefix}-tab-${phase.id}`}
        tone="alt"
        className="mt-5 grid gap-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)]"
      >
        <div>
          <p className="flex items-center gap-2 text-accent-ink">
            <Icon name={isIconName(phase.icon) ? phase.icon : 'route'} />
            <span className="spec-label">{Math.round(phase.weight * 100)}% of the effort</span>
          </p>
          <h3 className="mt-2 text-xl">{phase.label}</h3>
          <p className="mt-2 text-sm text-ink-muted">{phase.summary}</p>
          <p className="mt-4 text-sm">
            <span className="spec-label mr-2">Your part</span>
            {phase.clientRole}
          </p>
        </div>
        <div>
          <p className="spec-label mb-2">What happens</p>
          <ul className="space-y-2 text-sm">
            {phase.activities.map((a) => (
              <li key={a} className="flex items-start gap-2.5"><Icon name="check" className="mt-1 shrink-0 text-accent-ink" />{a}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="spec-label mb-2">What you receive</p>
          <ul className="space-y-2 text-sm">
            {phase.deliverables.map((d) => (
              <li key={d} className="flex items-start gap-2.5"><Icon name="package" className="mt-1 shrink-0 text-accent-ink" />{d}</li>
            ))}
          </ul>
          <p className="mt-4 flex items-start gap-2.5 border-t border-rule pt-4 text-sm">
            <Icon name="flag" className="mt-1 shrink-0 text-accent-ink" />
            <span><span className="spec-label mr-2">Gate</span>{phase.gate}</span>
          </p>
        </div>
      </Panel>
    </div>
  );
}
