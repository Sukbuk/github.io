import { Disclosure } from '../components/Disclosure';
import { Icon } from '../components/Icon';
import { Panel } from '../components/Panel';
import { Reveal } from '../components/Reveal';
import { SpecList, SpecRow } from '../components/SpecRow';
import { CtaBand } from '../components/ui/CtaBand';
import { PageHero, SectionHead } from '../components/ui/PageHero';
import { IconTile } from '../components/ui/Stat';
import { content } from '../content';

const { trust, process, pricing } = content;

export default function Trust() {
  return (
    <>
      <PageHero
        eyebrow="Trust"
        title="What you can count on"
        lede="Commitments, not slogans. Each one is written into the scope document before work starts, so you can hold us to it."
      />

      <section aria-labelledby="commitments-heading" className="container-base py-14 md:py-16">
        <SectionHead id="commitments-heading" eyebrow="Commitments" title="How every engagement runs" />
        <Reveal>
          <ul className="grid gap-6 md:grid-cols-2">
            {trust.commitments.map((c) => (
              <li key={c.id}>
                <Panel className="h-full">
                  <div className="flex items-center gap-4">
                    <IconTile name={c.icon} />
                    <h3 className="text-xl">{c.title}</h3>
                  </div>
                  <p className="mt-4 text-ink-muted">{c.body}</p>
                  <ul className="mt-4 space-y-2 border-t border-rule pt-4 text-sm">
                    {c.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <Icon name="check" className="mt-1 shrink-0 text-accent-ink" />
                        {pt}
                      </li>
                    ))}
                  </ul>
                </Panel>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      <section aria-labelledby="gates-heading" className="border-y border-rule bg-panel">
        <div className="container-base grid gap-10 py-14 md:py-16 lg:grid-cols-2">
          <div>
            <SectionHead id="gates-heading" eyebrow="Sign-off" title="You approve every phase before the next begins" />
            <ol className="divide-y divide-rule border-y border-rule">
              {process.phases.map((p, i) => (
                <li key={p.id} className="flex items-start gap-4 py-3 text-sm">
                  <span className="spec-value pt-0.5 text-accent-ink">{String(i + 1).padStart(2, '0')}</span>
                  <span>
                    <span className="block font-semibold">{p.label}</span>
                    <span className="text-ink-muted">{p.gate}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <SectionHead id="ownership-heading" eyebrow="Ownership" title="Who owns what" />
            <Panel>
              <SpecList>
                {trust.ownership.map((o) => (
                  <SpecRow key={o.label} label={o.label}>{o.value}</SpecRow>
                ))}
              </SpecList>
            </Panel>
            <p className="mt-4 text-sm text-ink-muted">
              Quotes are valid for {pricing.validDays} days. Changes after sign-off are written up and priced before work begins.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="faq-heading" className="container-base py-14 md:py-16">
        <SectionHead id="faq-heading" eyebrow="Questions" title="Common questions" />
        <Panel className="divide-y divide-rule p-0">
          {content.faqs.map((f, i) => (
            <Disclosure key={f.q} title={f.q} defaultOpen={i === 0}>
              <p className="text-ink-muted">{f.a}</p>
            </Disclosure>
          ))}
        </Panel>
        <Panel tone="alt" className="mt-8 flex items-start gap-3">
          <Icon name="info" className="mt-0.5 shrink-0 text-ink-muted" />
          <p className="text-sm text-ink-muted">{trust.disclosure}</p>
        </Panel>
      </section>

      <CtaBand />
    </>
  );
}
