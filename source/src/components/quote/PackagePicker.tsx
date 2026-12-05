import { content } from '../../content';
import type { PricingPackage } from '../../content';
import { formatWeeks, packagePriceLabel, defaultSelection, priceItem } from '../../engine/pricing';
import { BILLING_LABEL, bundleHintsFor, groupPackagesByTrack } from '../../engine/pricing/ui';
import { cx } from '../../lib/cx';
import { Chip } from '../Chip';
import { Icon, isIconName } from '../Icon';

const { pricing } = content;

function Option({ pkg, selected, quoted, onPick }: { pkg: PricingPackage; selected: boolean; quoted: string[]; onPick: (id: string) => void }) {
  const price = packagePriceLabel(pricing, pkg.id);
  const weeks = priceItem(pricing, defaultSelection(pricing, pkg.id)).weeks;
  const hint = selected ? undefined : bundleHintsFor(pricing, quoted, pkg.id).find((h) => h.active);
  return (
    <li>
      <button
        type="button"
        disabled={selected}
        onClick={() => onPick(pkg.id)}
        className={cx(
          'group flex h-full min-h-11 w-full flex-col rounded-lg border p-4 text-left transition-[border-color,box-shadow] duration-300 ease-standard',
          selected ? 'cursor-default border-accent bg-panel-alt' : 'border-rule bg-panel hover:border-rule-strong hover:shadow-halo-hover',
        )}
      >
        <span className="flex items-center justify-between gap-3">
          <Chip variant={selected ? 'accent' : 'muted'}>{BILLING_LABEL[pkg.kind]}</Chip>
          {selected ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-ink">
              <Icon name="check" /> In your quote
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-ink">
              <Icon name="plus" /> Add
            </span>
          )}
        </span>
        <span className="mt-3 text-base font-semibold text-ink">{pkg.label}</span>
        <span className="mt-1 text-sm text-ink-muted">{pkg.summary}</span>
        <span className="mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          {price.lead && <span className="text-sm text-ink-muted">{price.lead}</span>}
          <span className="font-mono text-lg font-medium text-accent-ink">{price.amount}</span>
          {price.unit && <span className="text-sm text-ink-muted">{price.unit}</span>}
          <span className="text-xs text-ink-muted">
            {price.note}
            {weeks ? `, ${formatWeeks(weeks)}` : ''}
          </span>
        </span>
        {hint && (
          <span className="mt-2 flex items-start gap-1.5 text-xs text-success-ink">
            <Icon name="percent" className="mt-0.5 shrink-0" />
            <span>
              {hint.label}: {hint.hint}
            </span>
          </span>
        )}
      </button>
    </li>
  );
}

/**
 * Every package, grouped by track, as a list of buttons that add the package to the quote. `selected` are
 * the ids already in the quote, so bundle credits that the next pick would trigger can be shown beforehand.
 */
export function PackagePicker({ selected, onPick }: { selected: string[]; onPick: (id: string) => void }) {
  const groups = groupPackagesByTrack(content.tracks, content.services, content.packages);
  return (
    <div className="space-y-8">
      {groups.map(({ track, packages }) => (
        <section key={track.id} aria-labelledby={`pick-${track.id}`}>
          <div className="mb-3 flex items-start gap-3">
            <span aria-hidden className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-sm border border-rule-strong bg-panel-alt text-accent-ink">
              <Icon name={isIconName(track.icon) ? track.icon : 'layers'} />
            </span>
            <div>
              <h3 id={`pick-${track.id}`} className="text-lg">{track.label}</h3>
              <p className="text-sm text-ink-muted">{track.tagline}</p>
            </div>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {packages.map((pkg) => (
              <Option key={pkg.id} pkg={pkg} selected={selected.includes(pkg.id)} quoted={selected} onPick={onPick} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
