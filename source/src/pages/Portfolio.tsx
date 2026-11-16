import { Button } from '../components/Button';
import { Configurator } from '../components/Configurator';
import { Panel } from '../components/Panel';
import projects from '../data/projects.json';
import type { Project } from '../types';

const PROJECTS: Project[] = projects;

export default function Portfolio() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-rule">
        <div aria-hidden className="bg-blueprint absolute inset-0 [mask-image:linear-gradient(to_bottom,black_35%,transparent)]" />
        <div className="container-base relative py-16 md:py-20">
          <p className="spec-label mb-3">Portfolio</p>
          <h1>Selected work</h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-muted">
            Case studies with the problem, the solution, and the measured outcome. Set parameters to filter the list.
          </p>
        </div>
      </section>

      <div className="container-base py-12 md:py-16">
        <Configurator projects={PROJECTS} openFirst />

        <Panel className="mt-16 flex flex-col items-start gap-6 p-8 md:flex-row md:items-center md:justify-between md:p-10">
          <div className="max-w-xl">
            <h2>Interested in similar results?</h2>
            <p className="mt-3 text-lg text-ink-muted">
              Let's discuss your initiative and how a similar approach could deliver impact for your organization.
            </p>
          </div>
          <Button to="/contact" size="lg" iconRight="arrow-right">Start a conversation</Button>
        </Panel>
      </div>
    </>
  );
}
