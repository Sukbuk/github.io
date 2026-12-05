import { AnimatePresence, m } from 'framer-motion';
import { useConfigurator } from '../hooks/useConfigurator';
import type { Project } from '../content';
import { BomRow } from './BomRow';
import { Button } from './Button';
import { Icon } from './Icon';
import { Panel } from './Panel';
import { ParameterPanel } from './ParameterPanel';

interface ConfiguratorProps {
  projects: Project[];
  /** Expand the first row on load (used on the portfolio page). */
  openFirst?: boolean;
}

/** Parameter panel plus live result list. The portfolio presented as the kind of product its author builds. */
export function Configurator({ projects, openFirst = false }: ConfiguratorProps) {
  const { facets, results, total, activeCount, toggle, reset } = useConfigurator(projects);
  const indexOf = (id: string) => projects.findIndex((p) => p.id === id) + 1;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[296px_minmax(0,1fr)] lg:gap-8">
      <ParameterPanel
        facets={facets}
        activeCount={activeCount}
        onToggle={toggle}
        onReset={reset}
        className="lg:sticky lg:top-20"
      />

      <section aria-label="Results" className="min-w-0">
        <p role="status" className="spec-label mb-4">
          <span className="spec-value">{results.length}</span> of {total} configurations
        </p>

        {results.length > 0 ? (
          <ul className="space-y-4">
            <AnimatePresence mode="popLayout" initial={false}>
              {results.map((project) => (
                <m.li
                  key={project.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                >
                  <BomRow project={project} index={indexOf(project.id)} defaultOpen={openFirst && indexOf(project.id) === 1} />
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <Panel tone="alt" className="flex flex-col items-start gap-4 p-8">
            <Icon name="sliders" size={24} className="text-icon" />
            <div>
              <h3>No configuration matches</h3>
              <p className="mt-1 max-w-md text-ink-muted">
                That combination of parameters has no projects. Remove a parameter to widen the results.
              </p>
            </div>
            <Button variant="secondary" icon="reset" onClick={reset}>
              Reset parameters
            </Button>
          </Panel>
        )}
      </section>
    </div>
  );
}
