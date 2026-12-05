import { content } from '../content';
import { formatMoney } from '../engine/pricing';
import { features } from '../engine/react/instances';
import { derivedPricingFaqs, pricingFaqs } from '../engine/pricing/ui';
import { Button } from '../components/Button';
import { Disclosure } from '../components/Disclosure';
import { Panel } from '../components/Panel';
import { Reveal } from '../components/Reveal';
import { EstimateTeaser } from '../components/pricing/EstimateTeaser';
import { PackageBrowser } from '../components/pricing/PackageBrowser';
import { AddOnsList, BundleExplainer, Guarantees, RatesCard, TermsGlance } from '../components/pricing/PricingDetails';
import { PriceFactors } from '../components/pricing/PriceFactors';
import { ProposedNotice } from '../components/pricing/ProposedNotice';
import { TierComparison } from '../components/pricing/TierComparison';
import { CtaBand } from '../components/ui/CtaBand';
import { PageHero, SectionHead } from '../components/ui/PageHero';
import { Stat } from '../components/ui/Stat';

const { pricing } = content;

const fixedPrices = content.packages.flatMap((p) => (p.kind === 'fixed' ? [p.price] : []));
const monthlyPrices = content.packages.flatMap((p) => (p.kind === 'subscription' ? [p.monthly] : []));
const hasPlans = monthlyPrices.length > 0;
const hasScoped = content.packages.some((p) => p.kind === 'scoped');

const faqs = (() => {
  const seen = new Set<string>();
  return [...derivedPricingFaqs(pricing), ...pricingFaqs(content.faqs)].filter((f) => !seen.has(f.q) && seen.add(f.q));
})();

const SECTIONS = [
  { id: 'packages', label: 'Packages', show: true },
  { id: 'compare', label: 'Monthly plans', show: hasPlans },
  { id: 'how', label: 'How the price is built', show: true },
  { id: 'estimate', label: 'Try an estimate', show: hasScoped },
  { id: 'extras', label: 'Add-ons and credits', show: pricing.addOns.length > 0 || pricing.bundles.length > 0 },
  { id: 'terms', label: 'Rates and terms', show: true },
  { id: 'guarantees', label: 'Guarantees', show: true },
  { id: 'faq', label: 'Questions', show: faqs.length > 0 },
].filter((s) => s.show);

/** The transparent pricing hub: every package, how each price is built, and a live estimate, before any call. */
export default function Pricing() {
  return (
    <>
      <PageHero
        eyebrow="Pricing"
        title="Know the price before the call"
        lede="Every package shows what it costs, what you get and how long it takes. Scoped work shows a range that narrows as you describe it. You can tell whether it fits your budget without a conversation."
        actions={
          <>
            {features.quote && (
              <Button to="/quote" size="lg" iconRight="arrow-right">
                Build a quote
              </Button>
            )}
            {features.booking && (
              <Button to="/book" variant="secondary" size="lg" icon="calendar">
                Book a call
              </Button>
            )}
            {!features.quote && !features.booking && (
              <Button to="/contact" size="lg" iconRight="arrow-right">
                Contact
              </Button>
            )}
          </>
        }
        aside={
          <Panel spotlight aria-label="Pricing at a glance">
            <p className="spec-label">At a glance</p>
            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5">
              <Stat label="Packages" value={content.packages.length} />
              {fixedPrices.length > 0 && <Stat label="Fixed from" value={formatMoney(Math.min(...fixedPrices))} />}
              {hasPlans && <Stat label="Monthly from" value={formatMoney(Math.min(...monthlyPrices))} />}
              <Stat label="Quote valid" value={`${pricing.validDays} days`} />
            </div>
            <ProposedNotice className="mt-5" />
          </Panel>
        }
      />

      <nav
        aria-label="On this page"
        className="scroll-thin sticky top-14 z-30 overflow-x-auto border-b border-rule bg-canvas/95 backdrop-blur print:hidden"
      >
        <ul className="container-base flex min-w-max items-center gap-1 py-1">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="inline-flex min-h-11 items-center rounded-sm px-3 text-sm font-medium text-ink-muted transition-colors duration-300 ease-standard hover:bg-panel-alt hover:text-ink"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <section id="packages" aria-labelledby="packages-heading" className="container-base scroll-mt-28 py-14 md:py-20">
        <SectionHead
          id="packages-heading"
          eyebrow="Packages"
          title="Pick how you want to work"
          lede="Fixed packages have one price. Scoped packages start from a figure and move with your answers. Monthly plans include hours. Custom work is scoped with you."
        />
        <PackageBrowser />
      </section>

      {hasPlans && (
        <section id="compare" aria-labelledby="compare-heading" className="scroll-mt-28 border-y border-rule bg-panel">
          <div className="container-base py-14 md:py-20">
            <Reveal>
              <SectionHead
                id="compare-heading"
                eyebrow="Monthly plans"
                title="Compare the plans side by side"
                lede="Choose a commitment and every price below updates, discount included."
              />
              <TierComparison />
            </Reveal>
          </div>
        </section>
      )}

      <section id="how" aria-labelledby="how-heading" className="container-base scroll-mt-28 py-14 md:py-20">
        <Reveal>
          <SectionHead
            id="how-heading"
            eyebrow="How the price is built"
            title="Three things move a price. All of them are yours to set."
            lede="Scoped prices start from a base, add the drivers you choose, then apply how clear the scope is, how soon you need it, and how you pay."
          />
          <PriceFactors />
        </Reveal>
      </section>

      {hasScoped && (
        <section id="estimate" aria-labelledby="estimate-heading" className="scroll-mt-28 border-y border-rule bg-panel">
          <div className="container-base py-14 md:py-20">
            <Reveal>
              <SectionHead
                id="estimate-heading"
                eyebrow="Try it"
                title="See a range move as you answer"
                lede="A taste of the quote builder. Change the answers and watch the expected price and its range respond."
              />
              <EstimateTeaser />
            </Reveal>
          </div>
        </section>
      )}

      {(pricing.addOns.length > 0 || pricing.bundles.length > 0) && (
        <section id="extras" aria-label="Add-ons and bundle credits" className="container-base scroll-mt-28 py-14 md:py-20">
          <Reveal className="space-y-14">
            {pricing.addOns.length > 0 && (
              <div>
                <SectionHead
                  id="extras-heading"
                  eyebrow="Add-ons"
                  title="Extras you can attach"
                  lede="Each add-on has its own price and says how much time it adds. They attach to the packages listed on them."
                />
                <AddOnsList />
              </div>
            )}
            {pricing.bundles.length > 0 && (
              <div>
                <SectionHead
                  id="bundles-heading"
                  eyebrow="Bundle credits"
                  title="Some combinations cost less"
                  lede="When one package leads naturally into another, the first is credited. The example is priced by the same engine as your quote."
                />
                <BundleExplainer />
              </div>
            )}
          </Reveal>
        </section>
      )}

      <section id="terms" aria-labelledby="terms-heading" className="scroll-mt-28 border-y border-rule bg-panel">
        <div className="container-base py-14 md:py-20">
          <Reveal>
            <SectionHead id="terms-heading" eyebrow="Rates and terms" title="The fine print, in plain sight" />
            <div className="grid gap-6 lg:grid-cols-2">
              <RatesCard />
              <TermsGlance />
            </div>
          </Reveal>
        </div>
      </section>

      <section id="guarantees" aria-labelledby="guarantees-heading" className="container-base scroll-mt-28 py-14 md:py-20">
        <Reveal>
          <SectionHead id="guarantees-heading" eyebrow="Guarantees" title="What you can count on" />
          <Guarantees />
        </Reveal>
      </section>

      {faqs.length > 0 && (
        <section id="faq" aria-labelledby="faq-heading" className="container-base scroll-mt-28 pb-14 md:pb-20">
          <SectionHead id="faq-heading" eyebrow="Questions" title="Before you ask" />
          <Panel className="divide-y divide-rule p-0">
            {faqs.map((f, i) => (
              <Disclosure key={f.q} title={f.q} defaultOpen={i === 0}>
                <p className="text-ink-muted">{f.a}</p>
              </Disclosure>
            ))}
          </Panel>
          <ProposedNotice className="mt-6" />
        </section>
      )}

      <CtaBand />
    </>
  );
}
