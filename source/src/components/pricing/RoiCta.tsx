import { content } from '../../content';
import { formatMoney, packagePriceLabel } from '../../engine/pricing';
import { features } from '../../engine/react/instances';
import { closestPackage } from '../../engine/pricing/ui';
import { Button } from '../Button';
import { Panel } from '../Panel';
import { ProposedNotice } from './ProposedNotice';

const { pricing } = content;

/** Turns the calculator's build cost into a next step: the nearest priced package if one is close, otherwise a plain invitation to price it. */
export function RoiCta({ buildCost }: { buildCost: number }) {
  const fit = closestPackage(pricing, buildCost);
  const pkg = fit ? content.packageById(fit.packageId) : undefined;
  const label = fit ? packagePriceLabel(pricing, fit.packageId) : undefined;

  const quote = features.quote;
  const primary = pkg ? (quote ? `/quote?pkg=${pkg.id}` : '/contact') : quote ? '/quote' : '/contact';

  return (
    <Panel spotlight className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
      <div className="max-w-2xl">
        <p className="spec-label">Next step</p>
        {pkg && label ? (
          <>
            <h3 className="mt-2 text-xl">A build cost of {formatMoney(buildCost)} is close to {pkg.label}</h3>
            <p className="mt-2 text-ink-muted">
              It prices at <span className="font-mono text-ink">{label.lead ? `${label.lead.toLowerCase()} ` : ''}{label.amount}</span> to start with. Open it in the quote
              builder to set the details and see the exact figure and dates.
            </p>
          </>
        ) : (
          <>
            <h3 className="mt-2 text-xl">Replace the guess with a real build cost</h3>
            <p className="mt-2 text-ink-muted">
              The quote builder prices a package from your answers and shows the dates, so the build cost here is a number you can stand behind.
            </p>
          </>
        )}
        <ProposedNotice className="mt-3" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Button to={primary} size="lg" iconRight="arrow-right">
          {pkg ? (quote ? 'Price this package' : 'Talk to us') : quote ? 'Open the quote builder' : 'Talk to us'}
        </Button>
        {features.booking && (
          <Button to="/book" variant="secondary" size="lg" icon="calendar">
            Book a call
          </Button>
        )}
      </div>
    </Panel>
  );
}
