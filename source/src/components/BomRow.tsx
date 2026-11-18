import { useId, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import type { Project } from '../content';
import { cx } from '../lib/cx';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { Panel } from './Panel';
import { SpecList, SpecRow } from './SpecRow';

interface BomRowProps {
  project: Project;
  /** 1-based position in the full, unfiltered list, so numbering stays stable while filtering. */
  index: number;
  defaultOpen?: boolean;
}

/** A project rendered as a bill-of-materials row: collapsed summary, expandable spec sheet. */
export function BomRow({ project, index, defaultOpen = false }: BomRowProps) {
  const [open, setOpen] = useState(defaultOpen);
  const uid = useId();
  const buttonId = `${uid}-button`;
  const panelId = `${uid}-panel`;

  return (
    <Panel as="article" interactive className="p-0">
      <h3 className="text-base">
        <button
          id={buttonId}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-11 w-full flex-col gap-4 rounded-lg p-5 text-left sm:flex-row sm:items-center sm:gap-6"
        >
          <span className="flex min-w-0 flex-1 items-start gap-4">
            <span className="spec-label pt-1.5">{String(index).padStart(2, '0')}</span>
            <span className="min-w-0">
              <span className="block text-[1.375rem] font-semibold leading-snug text-ink">{project.title}</span>
              <span className="mt-0.5 block text-sm font-normal text-ink-muted">{project.subtitle}</span>
              <span className="spec-label mt-2 block">
                {project.company} · {project.date}
              </span>
            </span>
          </span>

          <span className="flex items-center justify-between gap-6 sm:justify-end">
            <span className="sm:text-right">
              <span className="block font-mono text-3xl font-medium leading-none text-accent-ink">{project.metric.value}</span>
              <span className="spec-label mt-1.5 block">{project.metric.label}</span>
            </span>
            <Icon
              name="chevron-down"
              size={24}
              className={cx('shrink-0 text-icon transition-transform duration-300 ease-standard', open && 'rotate-180')}
            />
          </span>
        </button>
      </h3>

      <ul className="flex flex-wrap gap-2 px-5 pb-5" aria-label="Technologies">
        {project.technologies.map((t) => (
          <li key={t}>
            <Chip swatch={t}>{t}</Chip>
          </li>
        ))}
      </ul>

      <div id={panelId}>
        <AnimatePresence initial={false}>
          {open && (
            <m.div
              key="spec"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
              className="overflow-hidden"
            >
              <SpecList className="mx-5 border-t border-rule pb-2">
                <SpecRow label="Challenge">{project.challenge}</SpecRow>
                <SpecRow label="Solution">{project.solution}</SpecRow>
                <SpecRow label="Outcome">
                  <span className="font-semibold">{project.outcome}</span>
                </SpecRow>
                <SpecRow label="Highlights">
                  <ul className="space-y-1.5">
                    {project.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <Icon name="check" className="mt-1 shrink-0 text-accent-ink" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </SpecRow>
                <SpecRow label="Industry">{project.industry}</SpecRow>
                <SpecRow label="Platform">{project.platform.join(', ')}</SpecRow>
                <SpecRow label="Engagement">{project.engagement}</SpecRow>
              </SpecList>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </Panel>
  );
}
