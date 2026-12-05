import { useSearchParams } from 'react-router-dom';
import { m } from 'framer-motion';
import { content } from '../../content';
import {
  BILLING_FILTERS,
  BILLING_LABEL,
  featuredPackageId,
  filterPackages,
  groupPackagesByTrack,
  kindCounts,
  parseBillingFilter,
  type BillingFilter,
} from '../../engine/pricing/ui';
import { Chip } from '../Chip';
import { PackageCard } from '../PackageCard';
import { Segmented } from '../ui/Segmented';

const BILLING_PARAM = 'billing';

/** Every package, grouped by track, behind a billing-type filter that lives in the URL (`?billing=fixed`). */
export function PackageBrowser() {
  const [params, setParams] = useSearchParams();
  const counts = kindCounts(content.packages);
  const requested = parseBillingFilter(params.get(BILLING_PARAM));
  const filter: BillingFilter = counts[requested] > 0 ? requested : 'all';

  const options = BILLING_FILTERS.filter((f) => counts[f] > 0).map((f) => ({
    value: f,
    label: BILLING_LABEL[f],
    hint: String(counts[f]),
  }));

  const select = (next: BillingFilter) => {
    const nextParams = new URLSearchParams(params);
    if (next === 'all') nextParams.delete(BILLING_PARAM);
    else nextParams.set(BILLING_PARAM, next);
    setParams(nextParams, { replace: true });
  };

  const visible = filterPackages(content.packages, filter);
  const groups = groupPackagesByTrack(content.tracks, content.services, visible);

  return (
    <div>
      <div className="max-w-xl">
        <Segmented label="Billing type" value={filter} onChange={select} options={options} />
      </div>
      <p className="mt-3 text-sm text-ink-muted" role="status" aria-live="polite">
        Showing {visible.length} of {content.packages.length} packages
      </p>

      <div className="mt-8 space-y-14">
        {groups.map(({ track, packages }) => {
          const featured = featuredPackageId(content.packagesForTrack(track.id));
          return (
            <section key={track.id} aria-labelledby={`track-${track.id}`}>
              <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 id={`track-${track.id}`} className="text-2xl">
                  {track.label}
                </h3>
                <Chip variant="muted">{track.billing}</Chip>
              </div>
              <p className="-mt-2 mb-6 max-w-2xl text-ink-muted">{track.tagline}</p>
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {packages.map((pkg, i) => (
                  <m.li
                    key={`${filter}-${pkg.id}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: Math.min(i, 5) * 0.04, ease: [0.4, 0, 0.2, 1] }}
                  >
                    <PackageCard pkg={pkg} featured={pkg.id === featured} />
                  </m.li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
