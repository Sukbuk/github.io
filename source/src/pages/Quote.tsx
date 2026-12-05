import { useMemo, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { content } from '../content';
import { formatMoney, priceQuote } from '../engine/pricing';
import { features } from '../engine/react/instances';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { ProposedNotice } from '../components/pricing/ProposedNotice';
import { ItemEditor } from '../components/quote/ItemEditor';
import { PackagePicker } from '../components/quote/PackagePicker';
import { QuotePrint } from '../components/quote/QuotePrint';
import { QuoteSend } from '../components/quote/QuoteSend';
import { QuoteSummary } from '../components/quote/QuoteSummary';
import { SummaryBar } from '../components/quote/SummaryBar';
import { quoteContext, shareUrl } from '../components/quote/quoteContext';
import { useSettled } from '../components/quote/useCountUp';
import { useQuote } from '../components/quote/useQuote';
import { PageHero } from '../components/ui/PageHero';

const { pricing } = content;

function Notice({ tone, children, onDismiss }: { tone: 'info' | 'warn'; children: string; onDismiss?: () => void }) {
  return (
    <div role={tone === 'warn' ? 'alert' : 'status'} className="flex items-start gap-3 rounded-sm border border-rule bg-panel-alt p-3 text-sm">
      <Icon name={tone === 'warn' ? 'warning' : 'info'} className={tone === 'warn' ? 'mt-0.5 shrink-0 text-warn-ink' : 'mt-0.5 shrink-0 text-icon'} />
      <p className="flex-1 text-ink">{children}</p>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="-m-2 inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-ink-muted hover:bg-panel hover:text-ink">
          <Icon name="x" />
        </button>
      )}
    </div>
  );
}

/** The instant quote: configure packages, see the price and dates change as you go, share it, print it, or send it. */
export default function Quote() {
  const quote = useQuote();
  const [now] = useState(() => new Date());
  const reduced = useReducedMotion();
  const sendRef = useRef<HTMLElement>(null);
  const sendInView = useInView(sendRef, { amount: 0.15 });

  const price = useMemo(() => priceQuote(pricing, { items: quote.items }, quoteContext(now)), [quote.items, now]);
  const link = useMemo(() => shareUrl(quote.items), [quote.items]);
  const selectedIds = quote.items.map((s) => s.packageId);
  const hasMore = content.packages.some((p) => !selectedIds.includes(p.id));

  const announcement = useSettled(
    price.items.length === 0
      ? 'No package selected.'
      : price.items.every((i) => i.contact)
        ? 'This quote is scoped on a call.'
        : `Estimate updated: expected ${formatMoney(price.oneTime.expected)} one time${price.monthly > 0 ? `, ${formatMoney(price.monthly)} a month` : ''}.`,
  );

  const goToSend = () => {
    const el = sendRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    window.setTimeout(() => el.querySelector<HTMLElement>('input')?.focus({ preventScroll: true }), reduced ? 0 : 350);
  };

  return (
    <>
      <div className="print:hidden">
        <PageHero
          compact
          eyebrow="Instant quote"
          title="Configure it, price it, send it"
          lede="Choose what you need and tune it. The price, the timeline and the real dates update as you go, with no call and no account. Every configuration is a link you can share."
        />

        <section aria-label="Quote builder" className="container-base py-8 pb-32 lg:pb-12">
          <div className="space-y-3 empty:hidden">
            {quote.notice && <Notice tone="warn" onDismiss={quote.dismissNotice}>{quote.notice}</Notice>}
            {quote.origin === 'shared' && quote.items.length > 0 && !quote.notice && (
              <Notice tone="info">Opened from a shared link. Anything you change updates the link in your address bar.</Notice>
            )}
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_26rem]">
            <div className="min-w-0 space-y-6">
              {quote.items.length === 0 ? (
                <>
                  <div>
                    <h2 className="text-2xl">Pick a package to start</h2>
                    <p className="mt-2 max-w-2xl text-ink-muted">
                      Each one shows what you get and what it costs. You can combine several, and some combinations earn a credit.
                    </p>
                    <ProposedNotice className="mt-3" />
                  </div>
                  <PackagePicker selected={selectedIds} onPick={quote.add} />
                </>
              ) : (
                <>
                  {quote.items.map((sel) => {
                    const pkg = content.packageById(sel.packageId);
                    const item = price.items.find((i) => i.packageId === sel.packageId);
                    if (!pkg || !item) return null;
                    return (
                      <ItemEditor
                        key={sel.packageId}
                        pkg={pkg}
                        selection={sel}
                        item={item}
                        onChange={(changes) => quote.patch(sel.packageId, changes)}
                        onRemove={() => quote.remove(sel.packageId)}
                      />
                    );
                  })}

                  {hasMore && (
                    <details className="group rounded-lg border border-rule bg-panel">
                      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 hover:bg-panel-alt sm:px-5 [&::-webkit-details-marker]:hidden">
                        <span className="flex items-center gap-2 text-base font-semibold text-ink">
                          <Icon name="plus" className="text-accent-ink" /> Add another package
                        </span>
                        <Icon name="chevron-down" className="text-icon transition-transform duration-300 ease-standard group-open:rotate-180" />
                      </summary>
                      <div className="space-y-6 border-t border-rule p-4 sm:p-5">
                        {pricing.bundles.length > 0 && (
                          <ul className="space-y-2">
                            {pricing.bundles.map((b) => (
                              <li key={b.id} className="flex items-start gap-2 text-sm text-ink">
                                <Icon name="percent" className="mt-1 shrink-0 text-success-ink" />
                                <span>
                                  <span className="font-semibold">{b.label}.</span> {b.hint}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                        <PackagePicker selected={selectedIds} onPick={quote.add} />
                      </div>
                    </details>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Button variant="ghost" icon="reset" onClick={quote.clear}>
                      Start over
                    </Button>
                    <ProposedNotice />
                  </div>
                </>
              )}
            </div>

            <aside
              aria-label="Your estimate"
              className="scroll-thin hidden lg:sticky lg:top-[4.5rem] lg:block lg:max-h-[calc(100dvh-5.5rem)] lg:overflow-y-auto"
            >
              <QuoteSummary price={price} items={quote.items} onSend={goToSend} />
            </aside>
          </div>

          {quote.items.length > 0 && (
            <section id="quote-send" ref={sendRef} aria-labelledby="quote-send-heading" className="mt-12 max-w-3xl scroll-mt-20">
              <h2 id="quote-send-heading" className="text-2xl">Send me this quote</h2>
              <p className="mt-2 text-ink-muted">
                Get it in your inbox with a link that reopens it.
                {features.booking ? ' Prefer to talk first? You can book a call after.' : ''}
              </p>
              <div className="mt-5">
                <QuoteSend items={quote.items} price={price} />
              </div>
            </section>
          )}
        </section>

        <SummaryBar price={price} items={quote.items} hidden={sendInView} onSend={goToSend} />
        <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>
      </div>

      <QuotePrint price={price} now={now} link={link} />
    </>
  );
}
