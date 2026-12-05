import { content } from '../../content';
import { features } from '../../engine/react/instances';
import { Button } from '../Button';
import { CapacityBadge } from '../CapacityBadge';

/** Closing call to action shared by every page: price it yourself, or talk to a person. */
export function CtaBand({ title = 'Scope it, price it, book it', lede }: { title?: string; lede?: string }) {
  const { nav } = content.engine;
  return (
    <section aria-labelledby="cta-heading" className="border-t border-rule bg-panel">
      <div className="container-base flex flex-col gap-6 py-14 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl">
          <h2 id="cta-heading">{title}</h2>
          <p className="mt-3 text-ink-muted">
            {lede ?? 'See an itemised price and timeline in a few minutes, or book a call with the person who will do the work. No sales process either way.'}
          </p>
          <CapacityBadge className="mt-4" />
        </div>
        <div className="flex flex-wrap gap-3">
          {features.quote && (
            <Button to={nav.cta.to} size="lg" iconRight="arrow-right">{nav.cta.label}</Button>
          )}
          {features.booking && (
            <Button to={nav.secondaryCta.to} variant="secondary" size="lg" icon="calendar">{nav.secondaryCta.label}</Button>
          )}
          {!features.quote && !features.booking && <Button to="/contact" size="lg" iconRight="arrow-right">Contact</Button>}
        </div>
      </div>
    </section>
  );
}
