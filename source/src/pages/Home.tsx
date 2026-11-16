import { Button } from '../components/Button';
import { Configurator } from '../components/Configurator';
import { Panel } from '../components/Panel';
import { Reveal } from '../components/Reveal';
import { SpecList, SpecRow } from '../components/SpecRow';
import experience from '../data/experience.json';
import { YEARS } from '../lib/career';
import professional from '../data/professional.json';
import projects from '../data/projects.json';
import { FACETS } from '../lib/facets';
import type { Project } from '../types';

const PROJECTS: Project[] = projects;
const current = experience.find((e) => e.current) ?? experience[0];

// Readouts are derived from the data files so they cannot drift from, or invent beyond, what is sourced there.
const PLATFORMS = new Set(PROJECTS.flatMap((p) => FACETS[1].values(p))).size;
const READOUTS = [
  { value: String(YEARS), unit: 'yrs', label: 'Years of experience' },
  { value: String(PROJECTS.length).padStart(2, '0'), unit: '', label: 'Case studies shipped' },
  { value: String(PLATFORMS).padStart(2, '0'), unit: '', label: 'Core platforms' },
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-rule">
        <div aria-hidden className="bg-blueprint absolute inset-0 [mask-image:linear-gradient(to_bottom,black_35%,transparent)]" />
        <div className="container-base relative grid items-center gap-10 py-16 md:py-24 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <p className="spec-label mb-4">{professional.tagline}</p>
            <h1>Architecting enterprise solutions</h1>
            <p className="mt-6 max-w-xl text-lg text-ink-muted">{professional.summary}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button to="/contact" size="lg" iconRight="arrow-right">Let's connect</Button>
              <Button to="/portfolio" variant="secondary" size="lg">View projects</Button>
            </div>
          </div>

          <Panel aria-label="Title block" className="p-0">
            <div className="flex items-center justify-between border-b border-rule px-5 py-3">
              <span className="spec-label">Title block</span>
              <span className="spec-label">Sheet 01</span>
            </div>
            <SpecList className="px-5">
              <SpecRow label="Name">{professional.name}</SpecRow>
              <SpecRow label="Role">{professional.title}</SpecRow>
              <SpecRow label="Employer">{current.company}</SpecRow>
              <SpecRow label="Focus">Revit API · Autodesk APS · Integrations</SpecRow>
              <SpecRow label="Location">{professional.location}</SpecRow>
            </SpecList>
          </Panel>
        </div>
      </section>

      <section aria-label="Key figures" className="border-b border-rule bg-panel">
        <dl className="container-base grid divide-y divide-rule py-2 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {READOUTS.map((r) => (
            <div key={r.label} className="px-0 py-6 sm:px-8 sm:first:pl-0">
              <dd className="font-mono text-5xl font-medium leading-none text-accent-ink">
                {r.value}
                {r.unit && <span className="ml-1 text-xl text-ink-muted">{r.unit}</span>}
              </dd>
              <dt className="spec-label mt-3">{r.label}</dt>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="work-heading" className="container-base py-16 md:py-24">
        <Reveal className="mb-10 max-w-2xl">
          <p className="spec-label mb-3">Selected work</p>
          <h2 id="work-heading">Configure the view</h2>
          <p className="mt-4 text-lg text-ink-muted">
            Set parameters to reconfigure the project list, the same way a customer configures a product. Every
            configuration is a shareable link.
          </p>
        </Reveal>
        <Configurator projects={PROJECTS} />
        <div className="mt-8">
          <Button to="/portfolio" variant="secondary" iconRight="arrow-right">View all case studies</Button>
        </div>
      </section>

      <section aria-labelledby="strengths-heading" className="border-y border-rule bg-panel">
        <div className="container-base py-16 md:py-24">
          <p className="spec-label mb-3">Capabilities</p>
          <h2 id="strengths-heading" className="mb-10">Core strengths</h2>
          <Reveal>
          <ol className="grid gap-4 md:grid-cols-2">
            {professional.strengths.map((s, i) => (
              <li key={s}>
                <Panel tone="alt" className="flex h-full items-start gap-4">
                  <span className="spec-value pt-1 text-accent-ink">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="text-lg">{s}</h3>
                </Panel>
              </li>
            ))}
          </ol>
          </Reveal>
        </div>
      </section>

      <section aria-labelledby="cta-heading" className="container-base py-16 md:py-24">
        <Reveal>
        <Panel className="flex flex-col items-start gap-6 p-8 md:flex-row md:items-center md:justify-between md:p-10">
          <div className="max-w-xl">
            <h2 id="cta-heading">Ready to scope your initiative?</h2>
            <p className="mt-3 text-lg text-ink-muted">
              Expert guidance, custom development, or technical leadership for your enterprise challenge.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button to="/contact" size="lg">Get in touch</Button>
            <Button to="/services" variant="secondary" size="lg">Explore services</Button>
          </div>
        </Panel>
        </Reveal>
      </section>
    </>
  );
}
