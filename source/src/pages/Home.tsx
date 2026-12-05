import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import { CapacityBadge } from '../components/CapacityBadge';
import { Chip } from '../components/Chip';
import { Configurator } from '../components/Configurator';
import { Icon, isIconName } from '../components/Icon';
import { PackageCard } from '../components/PackageCard';
import { Panel } from '../components/Panel';
import { ProcessExplorer } from '../components/ProcessExplorer';
import { Reveal } from '../components/Reveal';
import { SolutionFinder } from '../components/SolutionFinder';
import { SpecList, SpecRow } from '../components/SpecRow';
import { CtaBand } from '../components/ui/CtaBand';
import { SectionHead } from '../components/ui/PageHero';
import { IconTile } from '../components/ui/Stat';
import { content } from '../content';
import type { PricingPackage } from '../content';
import { formatDate, packagePriceLabel } from '../engine/pricing';
import { features } from '../engine/react/instances';

const { site, derived, engine, pricing } = content;

/** Three packages that show the range of how work is bought: a fixed price, a scoped project, a monthly plan. */
function pricingTeaser(): { pkg: PricingPackage; featured: boolean }[] {
  const fixed = content.packages.find((p) => p.kind === 'fixed');
  const scoped = content.packages.find((p) => p.kind === 'scoped');
  const subscription = content.packages.find((p) => p.kind === 'subscription');
  const tiers = subscription ? content.packagesForTrack(content.trackOfPackage(subscription).id) : [];
  const middle = tiers[Math.floor(tiers.length / 2)] ?? subscription;
  return [
    fixed && { pkg: fixed, featured: false },
    scoped && { pkg: scoped, featured: true },
    middle && { pkg: middle, featured: false },
  ].filter((x): x is { pkg: PricingPackage; featured: boolean } => Boolean(x));
}

const TOOLS = [
  { feature: 'roi', to: '/toolkit/roi-calculator', icon: 'calculator', title: 'ROI calculator', body: 'Turn hours saved into payback months for your own numbers.', time: '2 min' },
  { feature: 'readiness', to: '/toolkit/readiness-assessment', icon: 'gauge', title: 'Readiness assessment', body: 'Score how ready your team is and see the single best next step.', time: '4 min' },
  { feature: 'radar', to: '/toolkit/tech-radar', icon: 'radar', title: 'Tech radar', body: 'What is worth adopting, trialling or avoiding, and why.', time: '3 min' },
] as const;

export default function Home() {
  const current = derived.currentRole;
  const entry = pricingTeaser()[0]?.pkg;
  const entryPrice = entry ? packagePriceLabel(pricing, entry.id) : undefined;
  const commitments = content.trust.commitments;
  const teaser = pricingTeaser();
  const latest = content.insights.slice(0, 3);
  const tools = TOOLS.filter((t) => features[t.feature]);

  const figures = [
    { value: String(derived.yearsExperience), unit: 'yrs', label: 'Years of experience' },
    { value: String(content.projects.length).padStart(2, '0'), unit: '', label: 'Case studies shipped' },
    { value: String(content.packages.length).padStart(2, '0'), unit: '', label: 'Priced packages' },
    { value: String(derived.platformCount).padStart(2, '0'), unit: '', label: 'Core platforms' },
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-rule">
        <div aria-hidden className="bg-blueprint absolute inset-0 [mask-image:linear-gradient(to_bottom,black_35%,transparent)]" />
        <div className="container-base relative grid items-center gap-10 py-14 md:py-20 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <p className="spec-label mb-4">{site.hero.eyebrow}</p>
            <h1>{site.hero.headline}</h1>
            <p className="mt-6 max-w-xl text-lg text-ink-muted">{site.hero.lede}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {features.quote && <Button to={engine.nav.cta.to} size="lg" iconRight="arrow-right">{engine.nav.cta.label}</Button>}
              {features.booking && <Button to={engine.nav.secondaryCta.to} variant="secondary" size="lg" icon="calendar">{engine.nav.secondaryCta.label}</Button>}
              {!features.quote && !features.booking && <Button to="/contact" size="lg" iconRight="arrow-right">Get in touch</Button>}
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
              {commitments.slice(0, 3).map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  <Icon name="check" className="text-accent-ink" />
                  {c.title}
                </li>
              ))}
            </ul>
          </div>

          <Panel aria-label="Title block" spotlight className="p-0">
            <div className="flex items-center justify-between border-b border-rule px-5 py-3">
              <span className="spec-label">Title block</span>
              <CapacityBadge />
            </div>
            <SpecList className="px-5">
              <SpecRow label="Name">{site.name}</SpecRow>
              <SpecRow label="Role">{site.title}</SpecRow>
              <SpecRow label="Employer">{current.company}</SpecRow>
              <SpecRow label="Focus">{site.focus.join(' · ')}</SpecRow>
              {entry && entryPrice && (
                <SpecRow label="Starts at">
                  <span className="font-mono text-accent-ink">{entryPrice.amount}</span> for {entry.label.toLowerCase()}
                </SpecRow>
              )}
              <SpecRow label="Next start">{formatDate(engine.capacity.nextStart)}</SpecRow>
            </SpecList>
          </Panel>
        </div>
      </section>

      <section aria-label="Key figures" className="border-b border-rule bg-panel">
        <dl className="container-base grid grid-cols-2 divide-rule py-2 sm:grid-cols-4 sm:divide-x">
          {figures.map((r) => (
            <div key={r.label} className="px-0 py-6 sm:px-6 sm:first:pl-0">
              <dd className="font-mono text-4xl font-medium leading-none text-accent-ink md:text-5xl">
                {r.value}
                {r.unit && <span className="ml-1 text-lg text-ink-muted">{r.unit}</span>}
              </dd>
              <dt className="spec-label mt-3">{r.label}</dt>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="find-heading" className="container-base py-14 md:py-20">
        <SectionHead
          id="find-heading"
          eyebrow="Start here"
          title="Find your fit in four questions"
          lede="Answer in terms of what you need, not what we sell. The best-matching package updates after every answer, and the result opens a quote that is already configured."
        />
        <Reveal>
          <SolutionFinder />
        </Reveal>
      </section>

      <section aria-labelledby="practices-heading" className="border-y border-rule bg-panel">
        <div className="container-base py-14 md:py-20">
          <SectionHead
            id="practices-heading"
            eyebrow="Two practices"
            title="Build it, then make it stick"
            lede="Custom enterprise solutions, and coaching for the teams who have to adopt them. The second is what makes the first pay off."
          />
          <ul className="grid gap-6 lg:grid-cols-2">
            {content.publishedPractices.map((p) => (
              <li key={p.id}>
                <Panel className="flex h-full flex-col">
                  <p className="spec-label">{p.label}</p>
                  <h3 className="mt-2 text-2xl">
                    <Link to={`/${p.id}`} className="hover:text-accent-ink">{p.headline}</Link>
                  </h3>
                  <p className="mt-3 text-ink-muted">{p.summary}</p>
                  <ul className="mt-6 grid flex-1 gap-3 sm:grid-cols-2">
                    {content.tracksFor(p.id).map((t) => (
                      <li key={t.id}>
                        <Link
                          to={`/services/${t.id}`}
                          className="group flex h-full items-start gap-3 rounded-sm border border-rule p-3 transition-colors duration-300 ease-standard hover:border-accent hover:bg-panel-alt"
                        >
                          <IconTile name={t.icon} className="size-9" />
                          <span>
                            <span className="block font-semibold text-ink group-hover:text-accent-ink">{t.label}</span>
                            <span className="block text-sm text-ink-muted">{t.tagline}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Button to={`/${p.id}`} variant="secondary" iconRight="arrow-right" className="mt-6 self-start">{p.label}</Button>
                </Panel>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="process-heading" className="container-base py-14 md:py-20">
        <SectionHead
          id="process-heading"
          eyebrow="How it works"
          title="Five phases, each ending in a sign-off"
          lede="Nothing moves forward until you have accepted the last phase against written criteria."
          action={features.trust ? <Button to="/trust" variant="ghost" iconRight="arrow-right">Our commitments</Button> : undefined}
        />
        <Reveal>
          <ProcessExplorer />
        </Reveal>
      </section>

      {features.pricing && teaser.length > 0 && (
        <section aria-labelledby="pricing-heading" className="border-y border-rule bg-panel">
          <div className="container-base py-14 md:py-20">
            <SectionHead
              id="pricing-heading"
              eyebrow="Transparent pricing"
              title="Published prices, not a sales call"
              lede="Fixed prices where the scope is known, honest ranges where it is not, and monthly plans for ongoing work."
              action={<Button to="/pricing" variant="secondary" iconRight="arrow-right">All packages</Button>}
            />
            <ul className="grid gap-6 md:grid-cols-3">
              {teaser.map(({ pkg, featured }) => (
                <li key={pkg.id}>
                  <PackageCard pkg={pkg} featured={featured} />
                </li>
              ))}
            </ul>
            {pricing.status === 'proposed' && (
              <p className="mt-6 flex items-start gap-2 text-sm text-ink-muted">
                <Icon name="info" className="mt-0.5 shrink-0" />
                Proposed pricing, pending final confirmation. Every quote is valid for {pricing.validDays} days.
              </p>
            )}
          </div>
        </section>
      )}

      {features.trust && (
        <section aria-labelledby="trust-heading" className="container-base py-14 md:py-20">
          <SectionHead
            id="trust-heading"
            eyebrow="What you can count on"
            title="Commitments, in writing"
            lede={content.trust.disclosure}
          />
          <Reveal>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {commitments.map((c) => (
                <li key={c.id}>
                  <Panel tone="alt" className="flex h-full flex-col gap-3">
                    <IconTile name={isIconName(c.icon) ? c.icon : 'badge-check'} />
                    <h3 className="text-base">{c.title}</h3>
                  </Panel>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>
      )}

      <section aria-labelledby="work-heading" className="border-y border-rule bg-panel">
        <div className="container-base py-14 md:py-20">
          <SectionHead
            id="work-heading"
            eyebrow="Selected work"
            title="Configure the view"
            lede="Set parameters to reconfigure the project list, the same way a customer configures a product. Every configuration is a shareable link."
            action={<Button to="/portfolio" variant="secondary" iconRight="arrow-right">All case studies</Button>}
          />
          <Reveal>
            <Configurator projects={content.projects} />
          </Reveal>
        </div>
      </section>

      {(features.toolkit && tools.length > 0) && (
        <section aria-labelledby="toolkit-heading" className="container-base py-14 md:py-20">
          <SectionHead
            id="toolkit-heading"
            eyebrow="Free tools"
            title="Useful before you ever get in touch"
            lede="Real answers with no email required."
            action={<Button to="/toolkit" variant="secondary" iconRight="arrow-right">All tools</Button>}
          />
          <ul className="grid gap-6 md:grid-cols-3">
            {tools.map((t) => (
              <li key={t.to}>
                <Panel interactive spotlight className="flex h-full flex-col">
                  <div className="flex items-center justify-between">
                    <IconTile name={t.icon} />
                    <Chip variant="muted">{t.time}</Chip>
                  </div>
                  <h3 className="mt-4 text-xl">
                    <Link to={t.to} className="after:absolute after:inset-0 focus-visible:outline-none">{t.title}</Link>
                  </h3>
                  <p className="mt-2 flex-1 text-sm text-ink-muted">{t.body}</p>
                  <p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-accent-ink">Open <Icon name="arrow-right" /></p>
                </Panel>
              </li>
            ))}
          </ul>
        </section>
      )}

      {features.insights && latest.length > 0 && (
        <section aria-labelledby="insights-heading" className="border-t border-rule bg-panel">
          <div className="container-base py-14 md:py-20">
            <SectionHead
              id="insights-heading"
              eyebrow="Insights"
              title="Notes from the work"
              action={<Button to="/insights" variant="secondary" iconRight="arrow-right">All articles</Button>}
            />
            <ul className="grid gap-6 md:grid-cols-3">
              {latest.map((a) => (
                <li key={a.id}>
                  <Panel interactive className="flex h-full flex-col">
                    <p className="spec-label">{formatDate(a.date)} · {a.readingMinutes} min read</p>
                    <h3 className="mt-3 text-lg">
                      <Link to={`/insights/${a.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">{a.title}</Link>
                    </h3>
                    <p className="mt-2 text-sm text-ink-muted">{a.summary}</p>
                  </Panel>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <CtaBand />
    </>
  );
}
