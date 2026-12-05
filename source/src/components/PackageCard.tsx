import { content } from '../content';
import type { PricingPackage } from '../content';
import { features } from '../engine/react/instances';
import { defaultSelection, formatWeeks, packagePriceLabel, priceItem } from '../engine/pricing';
import { Button } from './Button';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { Panel } from './Panel';

const KIND_LABEL: Record<PricingPackage['kind'], string> = {
  fixed: 'Fixed price',
  scoped: 'Scoped',
  subscription: 'Monthly',
  custom: 'Custom',
};

/**
 * One package as a card: the headline price from the engine, how long it takes, what you get, and
 * the single next action. The card links into the quote builder with the package preselected.
 */
export function PackageCard({ pkg, featured = false, maxDeliverables = 4 }: { pkg: PricingPackage; featured?: boolean; maxDeliverables?: number }) {
  const price = packagePriceLabel(content.pricing, pkg.id);
  const item = priceItem(content.pricing, defaultSelection(content.pricing, pkg.id));
  const more = pkg.deliverables.length - maxDeliverables;
  const cta =
    pkg.kind === 'custom'
      ? { label: 'Book a scoping call', to: features.booking ? '/book' : '/contact' }
      : features.quote
        ? { label: 'Configure and price', to: `/quote?pkg=${pkg.id}` }
        : { label: 'Talk to us', to: '/contact' };

  return (
    <Panel interactive spotlight className={featured ? 'flex h-full flex-col border-accent' : 'flex h-full flex-col'}>
      <div className="flex items-center justify-between gap-3">
        <Chip variant={featured ? 'accent' : 'muted'}>{KIND_LABEL[pkg.kind]}</Chip>
        {item.weeks && <span className="spec-label">{formatWeeks(item.weeks)}</span>}
      </div>
      <h3 className="mt-4 text-xl">{pkg.label}</h3>
      <p className="mt-2 text-sm text-ink-muted">{pkg.summary}</p>
      <p className="mt-5 flex items-baseline gap-1.5">
        {price.lead && <span className="text-sm text-ink-muted">{price.lead}</span>}
        <span className="font-mono text-3xl font-medium text-accent-ink">{price.amount}</span>
        {price.unit && <span className="text-sm text-ink-muted">{price.unit}</span>}
      </p>
      <p className="text-xs text-ink-muted">{price.note}</p>
      <ul className="mt-5 flex-1 space-y-2.5 text-sm">
        {pkg.deliverables.slice(0, maxDeliverables).map((d) => (
          <li key={d} className="flex items-start gap-2.5">
            <Icon name="check" className="mt-1 shrink-0 text-accent-ink" />
            <span>{d}</span>
          </li>
        ))}
        {more > 0 && <li className="pl-6 text-ink-muted">and {more} more</li>}
      </ul>
      <Button to={cta.to} variant={featured ? 'primary' : 'secondary'} size="sm" iconRight="arrow-right" className="mt-6 self-start">
        {cta.label}
      </Button>
    </Panel>
  );
}
