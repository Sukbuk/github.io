import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Disclosure } from '../components/Disclosure';
import { Icon } from '../components/Icon';
import { Panel } from '../components/Panel';
import { SpecList, SpecRow } from '../components/SpecRow';
import experience from '../data/experience.json';
import professional from '../data/professional.json';
import skills from '../data/skills.json';
import { YEARS, formatMonth } from '../lib/career';

type Level = 'expert' | 'proficient' | 'familiar';
const LEVEL_VARIANT = { expert: 'accent', proficient: 'neutral', familiar: 'muted' } as const;
const CORE_TECH = ['Revit API', 'APS', 'C#', '.NET', 'Python', 'React', 'TypeScript', 'SQL Server'];
const current = experience.find((e) => e.current) ?? experience[0];

export default function Resume() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-rule print:border-0">
        <div aria-hidden className="bg-blueprint absolute inset-0 [mask-image:linear-gradient(to_bottom,black_35%,transparent)]" />
        <div className="container-base relative flex flex-col gap-6 py-16 md:flex-row md:items-end md:justify-between md:py-20">
          <div>
            <p className="spec-label mb-3">Resume</p>
            <h1>{professional.name}</h1>
            <p className="mt-4 max-w-2xl text-lg text-ink-muted">
              {professional.title}. {YEARS}+ years of professional experience.
            </p>
          </div>
          <Button variant="secondary" icon="download" onClick={() => window.print()} className="print:hidden">
            Print or save as PDF
          </Button>
        </div>
      </section>

      <div className="container-base grid gap-10 py-12 md:py-16 lg:grid-cols-[minmax(0,1fr)_296px] lg:gap-12">
        <div className="min-w-0 space-y-14">
          <section aria-labelledby="exp-heading">
            <h2 id="exp-heading" className="mb-8">Experience</h2>
            <ol className="ml-2 space-y-6 border-l border-rule pl-6">
              {experience.map((job) => (
                <li key={job.id} className="relative before:absolute before:-left-[1.875rem] before:top-7 before:size-2.5 before:rounded-xs before:bg-accent">
                  <Panel className="break-inside-avoid">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                      <div>
                        <h3>{job.position}</h3>
                        <p className="font-semibold text-accent-ink">{job.company}</p>
                      </div>
                      <p className="spec-label sm:pt-2 sm:text-right">
                        {formatMonth(job.startDate)}–{job.endDate ? formatMonth(job.endDate) : 'Present'}
                        <span className="block">{job.location}</span>
                      </p>
                    </div>
                    <p className="mt-4 text-ink-muted">{job.description}</p>
                    <ul className="mt-4 space-y-2 text-sm">
                      {job.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2">
                          <Icon name="check" className="mt-1 shrink-0 text-accent-ink" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                    <ul className="mt-5 flex flex-wrap gap-2" aria-label="Skills used">
                      {job.skills.map((s) => (
                        <li key={s}><Chip variant="muted">{s}</Chip></li>
                      ))}
                    </ul>
                  </Panel>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="skills-heading" className="print:hidden">
            <h2 id="skills-heading" className="mb-8">Technical skills</h2>
            <Panel className="divide-y divide-rule p-0">
              {skills.categories.map((category, i) => (
                <Disclosure key={category.name} title={category.name} meta={`${category.skills.length} skills`} defaultOpen={i === 0}>
                  <ul className="divide-y divide-rule">
                    {category.skills.map((skill) => (
                      <li key={skill.name} className="flex items-center justify-between gap-4 py-3">
                        <div>
                          <p className="font-medium text-ink">{skill.name}</p>
                          <p className="spec-label mt-0.5">{skill.years} yrs</p>
                        </div>
                        <Chip variant={LEVEL_VARIANT[skill.level as Level]}>{skill.level}</Chip>
                      </li>
                    ))}
                  </ul>
                </Disclosure>
              ))}
            </Panel>
          </section>
        </div>

        <aside aria-label="Summary" className="space-y-6 lg:sticky lg:top-20 lg:self-start print:hidden">
          <Panel>
            <h2 className="spec-label mb-2">At a glance</h2>
            <SpecList>
              <SpecRow label="Experience" stacked>{YEARS}+ years</SpecRow>
              <SpecRow label="Role" stacked>{current.position}</SpecRow>
              <SpecRow label="Employer" stacked>{current.company}</SpecRow>
              <SpecRow label="Location" stacked>{professional.location}</SpecRow>
            </SpecList>
          </Panel>

          <Panel>
            <h2 className="spec-label mb-4">Core technologies</h2>
            <ul className="flex flex-wrap gap-2">
              {CORE_TECH.map((t) => (
                <li key={t}><Chip swatch={t}>{t}</Chip></li>
              ))}
            </ul>
          </Panel>

          <Panel tone="alt">
            <h2 className="text-lg">Interested?</h2>
            <p className="mt-2 text-sm text-ink-muted">Let's discuss how this experience can support your initiative.</p>
            <Button to="/contact" size="sm" iconRight="arrow-right" className="mt-4">Get in touch</Button>
          </Panel>
        </aside>
      </div>
    </>
  );
}
