import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Configurator } from '../components/Configurator';
import { Disclosure } from '../components/Disclosure';
import { Icon } from '../components/Icon';
import { Panel } from '../components/Panel';
import { Reveal } from '../components/Reveal';
import { CtaBand } from '../components/ui/CtaBand';
import { PageHero, SectionHead } from '../components/ui/PageHero';
import { IconTile } from '../components/ui/Stat';
import { content } from '../content';
import type { PracticeId } from '../content';
import { features } from '../engine/react/instances';
import { packagePriceLabel } from '../engine/pricing';
import NotFound from './NotFound';

/** The cheapest way in for a practice: its first fixed-price package, if it has one. */
function entryPackage(practice: PracticeId) {
  const ids = content.tracksFor(practice).flatMap((t) => content.packagesForTrack(t.id));
  return ids.find((p) => p.kind === 'fixed') ?? ids[0];
}

export default function Practice() {
  const params = useParams();
  const id = params.practice as PracticeId | undefined;
  if (!id || !content.isPublished(id)) return <NotFound />;

  const practice = content.practice(id);
  const tracks = content.tracksFor(id);
  const projects = content.projectsFor(id);
  const entry = entryPackage(id);
  const entryPrice = entry ? packagePriceLabel(content.pricing, entry.id) : undefined;

  return (
    <>
      <PageHero
        eyebrow={practice.label}
        title={practice.headline}
        lede={practice.summary}
        actions={
          <>
            {features.quote ? (
              <Button to="/quote" size="lg" iconRight="arrow-right">Price a project</Button>
            ) : (
              <Button to={practice.cta.to} size="lg" iconRight="arrow-right">{practice.cta.label}</Button>
            )}
            <Button to="/services" variant="secondary" size="lg">All services</Button>
          </>
        }
        aside={
          entry && entryPrice ? (
            <Panel spotlight aria-label="Where to start">
              <p className="spec-label">Where to start</p>
              <h2 className="mt-2 text-xl">{entry.label}</h2>
              <p className="mt-2 text-sm text-ink-muted">{entry.summary}</p>
              <p className="mt-4 flex items-baseline gap-1.5">
                {entryPrice.lead && <span className="text-sm text-ink-muted">{entryPrice.lead}</span>}
                <span className="font-mono text-3xl font-medium text-accent-ink">{entryPrice.amount}</span>
                {entryPrice.unit && <span className="text-sm text-ink-muted">{entryPrice.unit}</span>}
              </p>
              <Button to={features.quote ? `/quote?pkg=${entry.id}` : '/contact'} size="sm" iconRight="arrow-right" className="mt-5">
                {features.quote ? 'Configure and price' : 'Talk to us'}
              </Button>
            </Panel>
          ) : undefined
        }
      />

      <section aria-labelledby="tracks-heading" className="container-base py-14 md:py-20">
        <SectionHead
          id="tracks-heading"
          eyebrow="Tracks"
          title="Pick the kind of help you need"
          lede="Each track is a different way of working with different billing, so the price is clear before you start."
        />
        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {tracks.map((t) => {
            const count = content.packagesForTrack(t.id).length;
            return (
              <li key={t.id}>
                <Panel interactive spotlight className="flex h-full flex-col">
                  <div className="flex items-center justify-between gap-3">
                    <IconTile name={t.icon} />
                    <Chip variant="muted">{t.billing}</Chip>
                  </div>
                  <h3 className="mt-4 text-xl">
                    <Link to={`/services/${t.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">{t.label}</Link>
                  </h3>
                  <p className="mt-1 font-medium text-accent-ink">{t.tagline}</p>
                  <p className="mt-3 flex-1 text-sm text-ink-muted">{t.summary}</p>
                  <p className="mt-4 text-sm text-ink-muted">Ideal for: {t.idealFor[0]}</p>
                  <p className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-accent-ink">
                    {count} {count === 1 ? 'package' : 'packages'} <Icon name="arrow-right" />
                  </p>
                </Panel>
              </li>
            );
          })}
        </ul>
      </section>

      {projects.length > 0 && (
        <section aria-labelledby="work-heading" className="border-y border-rule bg-panel">
          <div className="container-base py-14 md:py-20">
            <Reveal>
              <SectionHead id="work-heading" eyebrow="Selected work" title="What this has looked like in practice" />
              <Configurator projects={projects} />
            </Reveal>
          </div>
        </section>
      )}

      <section aria-labelledby="faq-heading" className="container-base py-14 md:py-20">
        <SectionHead id="faq-heading" eyebrow="Questions" title="Before you ask" />
        <Panel className="divide-y divide-rule p-0">
          {content.faqs.map((f, i) => (
            <Disclosure key={f.q} title={f.q} defaultOpen={i === 0}>
              <p className="text-ink-muted">{f.a}</p>
            </Disclosure>
          ))}
        </Panel>
      </section>

      <CtaBand />
    </>
  );
}
