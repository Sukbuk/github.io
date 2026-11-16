import { Button } from '../components/Button';
import { Disclosure } from '../components/Disclosure';
import { Icon } from '../components/Icon';
import { Panel } from '../components/Panel';
import services from '../data/services.json';

const FAQ = [
  { q: 'How do we get started?', a: "Contact me with details about your initiative, and we'll schedule a discovery call to discuss needs, timeline, and engagement structure." },
  { q: "What's your engagement model?", a: 'I offer flexible arrangements: project-based, time and materials, retainer, or equity partnerships depending on the opportunity.' },
  { q: 'Do you work with remote teams?', a: "Yes. I'm based in San Francisco but work with teams globally. Communication is async-friendly, with regular sync meetings as needed." },
  { q: 'Can you work on existing projects?', a: 'Yes. I regularly join ongoing initiatives as a technical lead, architect, or team member to provide expertise and accelerate delivery.' },
];

export default function Services() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-rule">
        <div aria-hidden className="bg-blueprint absolute inset-0 [mask-image:linear-gradient(to_bottom,black_35%,transparent)]" />
        <div className="container-base relative py-16 md:py-20">
          <p className="spec-label mb-3">Services</p>
          <h1>Services and offerings</h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-muted">
            Consulting, development, and strategic guidance for enterprise-scale initiatives.
          </p>
        </div>
      </section>

      <div className="container-base space-y-20 py-12 md:py-16">
        <section aria-label="Service tiers">
          <ul className="grid gap-6 md:grid-cols-2">
            {services.map((service) => (
              <li key={service.id}>
                <Panel interactive className="flex h-full flex-col">
                  <p className="spec-label">Tier {String(service.tier).padStart(2, '0')}</p>
                  <h2 className="mt-2 text-2xl">{service.name}</h2>
                  <p className="mt-4 font-mono text-2xl font-medium text-accent-ink">{service.priceRange}</p>
                  <ul className="mt-6 flex-1 space-y-3 text-sm">
                    {service.includes.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Icon name="check" className="mt-1 shrink-0 text-accent-ink" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <Button to="/contact" variant="secondary" iconRight="arrow-right" className="mt-8 w-full">
                    Discuss {service.name.toLowerCase()}
                  </Button>
                </Panel>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="faq-heading" className="mx-auto max-w-3xl">
          <h2 id="faq-heading" className="mb-8">Frequently asked questions</h2>
          <Panel className="divide-y divide-rule p-0">
            {FAQ.map((f, i) => (
              <Disclosure key={f.q} title={f.q} defaultOpen={i === 0}>
                <p className="text-ink-muted">{f.a}</p>
              </Disclosure>
            ))}
          </Panel>
        </section>

        <Panel className="flex flex-col items-start gap-6 p-8 md:flex-row md:items-center md:justify-between md:p-10">
          <div className="max-w-xl">
            <h2>Ready to discuss your initiative?</h2>
            <p className="mt-3 text-lg text-ink-muted">Let's talk about your specific needs and how I can help deliver success.</p>
          </div>
          <Button to="/contact" size="lg" iconRight="arrow-right">Schedule a discovery call</Button>
        </Panel>
      </div>
    </>
  );
}
