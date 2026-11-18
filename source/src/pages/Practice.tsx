import { Button } from '../components/Button';
import { Configurator } from '../components/Configurator';
import { Disclosure } from '../components/Disclosure';
import { Icon } from '../components/Icon';
import { Panel } from '../components/Panel';
import { Reveal } from '../components/Reveal';
import { content } from '../content';
import type { PracticeId } from '../content';

/**
 * One page per published practice (e.g. /coaching). The id is passed in by the route rather than
 * read from params, because each practice gets its own static path. Draft practices have no route
 * at all, so an unfinished practice cannot be reached even by typing the URL.
 */
export default function Practice({ id }: { id: PracticeId }) {
  const found = content.practice(id);
  const services = content.servicesFor(id);
  const projects = content.projectsFor(id);

  return (
    <>
      <section className="relative overflow-hidden border-b border-rule">
        <div aria-hidden className="bg-blueprint absolute inset-0 [mask-image:linear-gradient(to_bottom,black_35%,transparent)]" />
        <div className="container-base relative py-16 md:py-20">
          <p className="spec-label mb-3">{found.label}</p>
          <h1>{found.headline}</h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-muted">{found.summary}</p>
          <Button to="/contact" size="lg" iconRight="arrow-right" className="mt-8">
            {found.cta.label}
          </Button>
        </div>
      </section>

      <div className="container-base space-y-20 py-12 md:py-16">
        {services.length > 0 && (
          <section aria-labelledby="offer-heading">
            <h2 id="offer-heading" className="mb-8">What's on offer</h2>
            <ul className="grid gap-6 md:grid-cols-2">
              {services.map((service) => (
                <li key={service.id}>
                  <Panel interactive className="flex h-full flex-col">
                    {/* A plain index: "Tier" would imply a price ladder, which only consulting has. */}
                    <p className="spec-label">{String(service.tier).padStart(2, '0')}</p>
                    <h3 className="mt-2 text-2xl">{service.name}</h3>
                    <p className="mt-3 text-sm text-ink-muted">{service.summary}</p>
                    <p className="mt-4 font-mono text-2xl font-medium text-accent-ink">{service.priceRange}</p>
                    <ul className="mt-6 flex-1 space-y-3 text-sm">
                      {service.includes.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Icon name="check" className="mt-1 shrink-0 text-accent-ink" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                </li>
              ))}
            </ul>
          </section>
        )}

        {projects.length > 0 && (
          <section aria-labelledby="proof-heading">
            <Reveal className="mb-8">
              <p className="spec-label mb-3">Proof</p>
              <h2 id="proof-heading">Selected {found.label.toLowerCase()} work</h2>
            </Reveal>
            <Configurator projects={projects} />
          </section>
        )}

        {content.faqs.length > 0 && (
          <section aria-labelledby="faq-heading" className="mx-auto max-w-3xl">
            <h2 id="faq-heading" className="mb-8">Frequently asked questions</h2>
            <Panel className="divide-y divide-rule p-0">
              {content.faqs.map((f, i) => (
                <Disclosure key={f.q} title={f.q} defaultOpen={i === 0}>
                  <p className="text-ink-muted">{f.a}</p>
                </Disclosure>
              ))}
            </Panel>
          </section>
        )}
      </div>
    </>
  );
}
