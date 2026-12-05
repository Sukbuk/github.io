import { content } from '../../content';
import { formatDate, formatHours, formatMoney, formatRange, formatWeeks, toIsoDate } from '../../engine/pricing';
import type { ItemPrice, PriceLine, QuotePrice } from '../../engine/pricing';
import { ProposedNotice } from '../pricing/ProposedNotice';

const signed = (line: PriceLine): string => (line.kind === 'base' || line.amount < 0 ? formatMoney(line.amount) : `+${formatMoney(line.amount)}`);

function ItemBlock({ item, index }: { item: ItemPrice; index: number }) {
  return (
    <section className="break-inside-avoid">
      <h3 className="flex items-baseline justify-between gap-4 border-b border-black pb-1 text-base font-semibold">
        <span>
          {index + 1}. {item.label}
        </span>
        <span className="font-mono text-sm font-normal">
          {item.contact ? 'Scoped on a call' : item.monthly ? `${formatMoney(item.monthly.monthlyAfterDiscount)}/month` : item.oneTime ? formatMoney(item.oneTime.expected) : ''}
        </span>
      </h3>
      {item.contact ? (
        <p className="py-1 text-sm">Not included in the totals.</p>
      ) : (
        <table className="w-full text-sm">
          <tbody>
            {item.lines.map((l) => (
              <tr key={l.id} className="border-b border-black/20 align-top">
                <td className="py-1 pr-4">
                  {l.label}
                  {l.detail && <span className="block text-xs opacity-70">{l.detail}</span>}
                </td>
                <td className="py-1 text-right font-mono tabular-nums">{signed(l)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {item.weeks && <p className="mt-1 text-xs opacity-70">Duration: {formatWeeks(item.weeks)}</p>}
    </section>
  );
}

/**
 * The quote as a document, shown only when printing or saving as PDF. It is built from the same `QuotePrice`
 * as the screen, in plain black on white so it reads the same whatever theme or skin is active.
 */
export function QuotePrint({ price, now, link }: { price: QuotePrice; now: Date; link: string }) {
  if (price.items.length === 0) return null;
  const ranged = Math.round(price.oneTime.low) !== Math.round(price.oneTime.high);
  const hasOneTime = price.oneTime.expected > 0 || price.items.some((i) => i.oneTime);

  return (
    <div className="quote-print hidden bg-white p-8 text-black print:block">
      <style>{'@media print { html, body { background: #fff !important; } .quote-print, .quote-print * { color: #000 !important; } }'}</style>
      <header className="flex items-end justify-between gap-6 border-b-2 border-black pb-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide">{content.site.name}</p>
          <h1 className="mt-1 text-3xl">Proposal</h1>
        </div>
        <dl className="text-right text-sm">
          <dt className="inline opacity-70">Prepared </dt>
          <dd className="inline font-mono">{formatDate(toIsoDate(now))}</dd>
          <br />
          <dt className="inline opacity-70">Valid until </dt>
          <dd className="inline font-mono">{formatDate(price.validUntil)}</dd>
        </dl>
      </header>

      <div className="mt-6 space-y-5">
        {price.items.map((item, i) => (
          <ItemBlock key={item.packageId} item={item} index={i} />
        ))}

        {price.credits.length > 0 && (
          <section className="break-inside-avoid">
            <h3 className="border-b border-black pb-1 text-base font-semibold">Bundle credit</h3>
            <table className="w-full text-sm">
              <tbody>
                {price.credits.map((c) => (
                  <tr key={c.bundleId} className="border-b border-black/20">
                    <td className="py-1 pr-4">{c.label}</td>
                    <td className="py-1 text-right font-mono tabular-nums">{formatMoney(c.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <section className="break-inside-avoid">
          <h3 className="border-b border-black pb-1 text-base font-semibold">Summary</h3>
          <table className="w-full text-sm">
            <tbody>
              {hasOneTime && (
                <tr className="border-b border-black/20">
                  <td className="py-1">Expected project total</td>
                  <td className="py-1 text-right font-mono tabular-nums">
                    {formatMoney(price.oneTime.expected)}
                    {ranged && <span className="block text-xs opacity-70">Estimate range {formatRange(price.oneTime.low, price.oneTime.high)}</span>}
                  </td>
                </tr>
              )}
              {price.monthly > 0 && (
                <>
                  <tr className="border-b border-black/20">
                    <td className="py-1">Monthly</td>
                    <td className="py-1 text-right font-mono tabular-nums">{formatMoney(price.monthly)}</td>
                  </tr>
                  <tr className="border-b border-black/20">
                    <td className="py-1">First year</td>
                    <td className="py-1 text-right font-mono tabular-nums">{formatMoney(price.firstYear)}</td>
                  </tr>
                </>
              )}
              {price.hours.high > 0 && (
                <tr className="border-b border-black/20">
                  <td className="py-1">Project hours</td>
                  <td className="py-1 text-right font-mono tabular-nums">{formatHours(price.hours)}</td>
                </tr>
              )}
              {price.weeks && (
                <tr className="border-b border-black/20">
                  <td className="py-1">Duration</td>
                  <td className="py-1 text-right font-mono tabular-nums">{formatWeeks(price.weeks)}</td>
                </tr>
              )}
              <tr className="border-b border-black/20">
                <td className="py-1">Start</td>
                <td className="py-1 text-right font-mono tabular-nums">{formatDate(price.start)}</td>
              </tr>
              {price.weeks && (
                <tr className="border-b border-black/20">
                  <td className="py-1">Launch</td>
                  <td className="py-1 text-right font-mono tabular-nums">{formatDate(price.launch)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        {price.timeline.length > 0 && (
          <section className="break-inside-avoid">
            <h3 className="border-b border-black pb-1 text-base font-semibold">Timeline</h3>
            <table className="w-full text-sm">
              <tbody>
                {price.timeline.map((p) => (
                  <tr key={p.id} className="border-b border-black/20">
                    <td className="py-1 pr-4">{p.label}</td>
                    <td className="py-1 text-right font-mono tabular-nums">
                      {formatDate(p.startDate)} to {formatDate(p.endDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {price.warnings.length > 0 && (
          <ul className="list-disc pl-5 text-sm">
            {price.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </div>

      <footer className="mt-8 border-t border-black pt-3 text-xs">
        <ProposedNotice />
        <p className="mt-1 break-all">Reopen and change this quote: {link}</p>
      </footer>
    </div>
  );
}
