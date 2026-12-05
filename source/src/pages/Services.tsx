import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Icon } from '../components/Icon';
import { Panel } from '../components/Panel';
import { ProcessExplorer } from '../components/ProcessExplorer';
import { Reveal } from '../components/Reveal';
import { CtaBand } from '../components/ui/CtaBand';
import { PageHero, SectionHead } from '../components/ui/PageHero';
import { IconTile } from '../components/ui/Stat';
import { content } from '../content';
import type { Track } from '../content';
import { packagePriceLabel } from '../engine/pricing';
import { features } from '../engine/react/instances';

function TrackCard({ track }: { track: Track }) {
  const packages = content.packagesForTrack(track.id);
  return (
    <Panel interactive spotlight className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3">
        <IconTile name={track.icon} />
        <Chip variant="muted">{track.billing}</Chip>
      </div>
      <h3 className="mt-4 text-xl">
        <Link to={`/services/${track.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">{track.label}</Link>
      </h3>
      <p className="mt-1 font-medium text-accent-ink">{track.tagline}</p>
      <p className="mt-3 text-sm text-ink-muted">{track.summary}</p>
      <ul className="mt-5 flex-1 divide-y divide-rule border-y border-rule text-sm">
        {packages.map((p) => {
          const price = packagePriceLabel(content.pricing, p.id);
          return (
            <li key={p.id} className="flex items-baseline justify-between gap-3 py-2">
              <span>{p.label}</span>
              <span className="whitespace-nowrap font-mono text-ink-muted">
                {price.lead && <span className="font-sans">{price.lead} </span>}
                {price.amount}
                {price.unit}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-accent-ink">
        See the {track.label.toLowerCase()} track <Icon name="arrow-right" />
      </p>
    </Panel>
  );
}

export default function Services() {
  const practices = content.publishedPractices;
  return (
    <>
      <PageHero
        eyebrow="Services"
        title="Choose how you want to work"
        lede="Every service is priced before you commit. Pick a track to see its packages, or let the finder recommend one in four questions."
        actions={
          <>
            <Button to="/#find" size="lg" icon="compass">Find my fit</Button>
            {features.pricing && <Button to="/pricing" variant="secondary" size="lg">See all prices</Button>}
          </>
        }
      />

      {practices.map((p) => (
        <section key={p.id} aria-labelledby={`${p.id}-heading`} className="container-base py-14 md:py-16">
          <SectionHead id={`${p.id}-heading`} eyebrow={p.label} title={p.headline} lede={p.summary} action={<Button to={`/${p.id}`} variant="ghost" iconRight="arrow-right">About {p.label.toLowerCase()}</Button>} />
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {content.tracksFor(p.id).map((t) => (
              <li key={t.id}>
                <TrackCard track={t} />
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section aria-labelledby="compare-heading" className="border-y border-rule bg-panel">
        <div className="container-base py-14 md:py-16">
          <SectionHead id="compare-heading" eyebrow="Compare" title="Which way of working fits?" lede="The same expertise, bought in the way that suits how certain your scope is." />
          <div className="scroll-thin overflow-x-auto rounded-lg border border-rule bg-canvas">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <caption className="sr-only">Service tracks compared by how they are billed and who they suit</caption>
              <thead>
                <tr className="border-b border-rule-strong">
                  <th scope="col" className="spec-label px-4 py-3">Track</th>
                  <th scope="col" className="spec-label px-4 py-3">How you pay</th>
                  <th scope="col" className="spec-label px-4 py-3">Ideal when</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {content.tracks.map((t) => (
                  <tr key={t.id}>
                    <th scope="row" className="px-4 py-3 align-top font-semibold">
                      <Link to={`/services/${t.id}`} className="text-accent-ink hover:underline">{t.label}</Link>
                    </th>
                    <td className="px-4 py-3 align-top text-ink-muted">{t.billing}</td>
                    <td className="px-4 py-3 align-top text-ink-muted">{t.idealFor[0]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section aria-labelledby="catalogue-heading" className="container-base py-14 md:py-16">
        <SectionHead id="catalogue-heading" eyebrow="Catalogue" title="What each service delivers" />
        <Reveal>
          <ul className="grid gap-4 md:grid-cols-2">
            {content.services.map((s) => {
              const track = content.trackById(s.track);
              return (
                <li key={s.id}>
                  <Panel tone="alt" className="h-full">
                    <p className="spec-label">{track?.label}</p>
                    <h3 className="mt-1 text-lg">{s.name}</h3>
                    <p className="mt-2 text-sm text-ink-muted">{s.summary}</p>
                    <p className="mt-3 text-sm"><span className="spec-label mr-2">Outcome</span>{s.outcome}</p>
                  </Panel>
                </li>
              );
            })}
          </ul>
        </Reveal>
      </section>

      <section aria-labelledby="how-heading" className="border-t border-rule bg-panel">
        <div className="container-base py-14 md:py-16">
          <SectionHead id="how-heading" eyebrow="Delivery" title="The same five phases every time" />
          <ProcessExplorer idPrefix="services-phase" />
        </div>
      </section>

      <CtaBand />
    </>
  );
}
