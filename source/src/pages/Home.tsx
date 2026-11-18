import { Button } from '../components/Button';
import { Configurator } from '../components/Configurator';
import { Panel } from '../components/Panel';
import { Reveal } from '../components/Reveal';
import { SpecList, SpecRow } from '../components/SpecRow';
import { content } from '../content';

const { site, derived } = content;
const PROJECTS = content.projects;
const current = derived.currentRole;

// Readouts come from the content layer, so they cannot drift from, or invent beyond, the data.
const READOUTS = [
  { value: String(derived.yearsExperience), unit: 'yrs', label: 'Years of experience' },
  { value: String(PROJECTS.length).padStart(2, '0'), unit: '', label: 'Case studies shipped' },
  { value: String(derived.platformCount).padStart(2, '0'), unit: '', label: 'Core platforms' },
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-rule">
        <div aria-hidden className="bg-blueprint absolute inset-0 [mask-image:linear-gradient(to_bottom,black_35%,transparent)]" />
        <div className="container-base relative grid items-center gap-10 py-16 md:py-24 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <p className="spec-label mb-4">{site.tagline}</p>
            <h1>Turning Autodesk technology into measurable value</h1>
            <p className="mt-6 max-w-xl text-lg text-ink-muted">{site.summary}</p>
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
              <SpecRow label="Name">{site.name}</SpecRow>
              <SpecRow label="Role">{site.title}</SpecRow>
              <SpecRow label="Employer">{current.company}</SpecRow>
              <SpecRow label="Focus">{site.focus.join(' · ')}</SpecRow>
              <SpecRow label="Location">{site.location}</SpecRow>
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

      <section aria-labelledby="practices-heading" className="container-base py-16 md:py-24">
        <div className="mb-10 max-w-2xl">
          <p className="spec-label mb-3">Two practices</p>
          <h2 id="practices-heading">Build it, then make it stick</h2>
          <p className="mt-4 text-lg text-ink-muted">
            I architect and deliver custom enterprise solutions, and I coach the teams who have to adopt them.
            The second is what makes the first pay off.
          </p>
        </div>
        <ul className="grid gap-6 md:grid-cols-2">
          {content.publishedPractices.map((p) => (
            <li key={p.id}>
              <Panel interactive className="flex h-full flex-col">
                <p className="spec-label">{p.label}</p>
                <h3 className="mt-2 text-2xl">{p.headline}</h3>
                <p className="mt-4 flex-1 text-ink-muted">{p.summary}</p>
                <Button to={`/${p.id}`} variant="secondary" iconRight="arrow-right" className="mt-6 self-start">
                  {p.label}
                </Button>
              </Panel>
            </li>
          ))}
        </ul>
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
            {site.strengths.map((s, i) => (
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

      <section aria-labelledby="pillars-heading" className="container-base py-16 md:py-24">
        <Reveal>
          <p className="spec-label mb-3">How I work</p>
          <h2 id="pillars-heading" className="mb-10">Processes, development, data, technology</h2>
          <dl className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {site.pillars.map((pillar, i) => (
              <div key={pillar.id} className="border-t-2 border-accent pt-4">
                <dt className="flex items-baseline gap-3">
                  <span className="spec-value text-accent-ink">{String(i + 1).padStart(2, '0')}</span>
                  <span className="text-lg font-semibold text-ink">{pillar.label}</span>
                </dt>
                <dd className="mt-3 text-sm leading-relaxed text-ink-muted">{pillar.body}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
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
            <Button to="/coaching" variant="secondary" size="lg">Explore coaching</Button>
          </div>
        </Panel>
        </Reveal>
      </section>
    </>
  );
}
