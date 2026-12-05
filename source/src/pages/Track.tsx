import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Configurator } from '../components/Configurator';
import { Disclosure } from '../components/Disclosure';
import { Icon } from '../components/Icon';
import { PackageCard } from '../components/PackageCard';
import { Panel } from '../components/Panel';
import { Reveal } from '../components/Reveal';
import { CtaBand } from '../components/ui/CtaBand';
import { PageHero, SectionHead } from '../components/ui/PageHero';
import { IconTile } from '../components/ui/Stat';
import { content } from '../content';
import { features } from '../engine/react/instances';
import NotFound from './NotFound';

export default function TrackPage() {
  const { track: id } = useParams();
  const track = id ? content.trackById(id) : undefined;
  if (!track) return <NotFound />;

  const services = content.servicesForTrack(track.id);
  const packages = content.packagesForTrack(track.id);
  const projects = content.projectsForTrack(track.id);
  const siblings = content.tracksFor(track.practice).filter((t) => t.id !== track.id);
  const practice = content.practice(track.practice);

  return (
    <>
      <PageHero
        eyebrow={`${practice.label} · ${track.billing}`}
        title={track.label}
        lede={`${track.tagline}. ${track.summary}`}
        actions={
          <>
            {features.quote && <Button to={`/quote?pkg=${packages[0]?.id ?? ''}`} size="lg" iconRight="arrow-right">Price this track</Button>}
            {features.booking && <Button to="/book" variant="secondary" size="lg" icon="calendar">Book a call</Button>}
          </>
        }
        aside={
          <Panel aria-label="Who this is for">
            <p className="spec-label mb-3">Ideal when</p>
            <ul className="space-y-3 text-sm">
              {track.idealFor.map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <Icon name="check" className="mt-1 shrink-0 text-accent-ink" />
                  {line}
                </li>
              ))}
            </ul>
          </Panel>
        }
      />

      <section aria-labelledby="packages-heading" className="container-base py-14 md:py-16">
        <SectionHead
          id="packages-heading"
          eyebrow="Packages"
          title={`Ways to buy ${track.label.toLowerCase()}`}
          lede="Prices are the defaults. The quote builder adjusts them for your scope and shows exactly why."
        />
        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {packages.map((p, i) => (
            <li key={p.id}>
              <PackageCard pkg={p} featured={packages.length > 2 && i === Math.floor(packages.length / 2)} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="included-heading" className="border-y border-rule bg-panel">
        <div className="container-base py-14 md:py-16">
          <SectionHead id="included-heading" eyebrow="What is included" title="The work behind each package" />
          <Panel className="divide-y divide-rule p-0">
            {services.map((s, i) => (
              <Disclosure key={s.id} title={s.name} meta={`${s.includes.length} items`} defaultOpen={i === 0}>
                <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                  <div>
                    <p className="text-ink-muted">{s.summary}</p>
                    <p className="mt-4 flex items-start gap-2.5 text-sm">
                      <IconTile name="target" className="size-8" />
                      <span><span className="spec-label mr-2">Outcome</span>{s.outcome}</span>
                    </p>
                  </div>
                  <ul className="space-y-2 text-sm">
                    {s.includes.map((line) => (
                      <li key={line} className="flex items-start gap-2.5">
                        <Icon name="check" className="mt-1 shrink-0 text-accent-ink" />
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              </Disclosure>
            ))}
          </Panel>
        </div>
      </section>

      {projects.length > 0 && (
        <section aria-labelledby="work-heading" className="container-base py-14 md:py-16">
          <SectionHead id="work-heading" eyebrow="Proof" title="Related work" />
          <Reveal>
            <Configurator projects={projects} />
          </Reveal>
        </section>
      )}

      {siblings.length > 0 && (
        <section aria-labelledby="other-heading" className="container-base pb-14 md:pb-16">
          <SectionHead id="other-heading" eyebrow={practice.label} title="Other ways to work together" />
          <ul className="flex flex-wrap gap-3">
            {siblings.map((t) => (
              <li key={t.id}>
                <Link
                  to={`/services/${t.id}`}
                  className="inline-flex min-h-11 items-center gap-3 rounded-sm border border-rule-strong px-4 py-2 transition-colors duration-300 ease-standard hover:border-accent hover:bg-panel-alt"
                >
                  <IconTile name={t.icon} className="size-8" />
                  <span>
                    <span className="block font-semibold">{t.label}</span>
                    <span className="block text-xs text-ink-muted">{t.billing}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <CtaBand />
    </>
  );
}
