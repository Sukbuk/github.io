import { useState } from 'react';
import { formatMoney } from '../../engine/pricing';
import type { QuotePrice, Selection } from '../../engine/pricing';
import { Button } from '../Button';
import { Dialog } from '../ui/Dialog';
import { AnimatedValue } from './AnimatedValue';
import { QuoteSummary } from './QuoteSummary';

/**
 * The result on screens too narrow for the side panel: a bar pinned above the phone navigation that shows the
 * headline figure and opens the full summary as a sheet. `hidden` lets the page step aside when the
 * send form is on screen, so the bar never covers the submit button.
 */
export function SummaryBar({
  price,
  items,
  hidden,
  onSend,
}: {
  price: QuotePrice;
  items: readonly Selection[];
  hidden: boolean;
  onSend: () => void;
}) {
  const [open, setOpen] = useState(false);
  if (price.items.length === 0) return null;

  const hasOneTime = price.oneTime.expected > 0 || price.items.some((i) => i.oneTime);
  const quotable = price.items.some((i) => !i.contact);
  const headline = hasOneTime ? price.oneTime.expected : price.monthly;

  return (
    <>
      {!hidden && (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 border-t border-rule-strong bg-panel shadow-bar md:bottom-0 md:pb-safe lg:hidden print:hidden">
          <div className="container-base flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="spec-label">{hasOneTime ? 'Expected total' : 'Monthly'}</p>
              <p className="font-mono text-xl font-medium text-accent-ink">
                {quotable ? (
                  <>
                    <AnimatedValue value={headline} format={formatMoney} />
                    {!hasOneTime && <span className="ml-1 text-xs font-normal text-ink-muted">/month</span>}
                  </>
                ) : (
                  <span className="text-base">Scoped on a call</span>
                )}
              </p>
            </div>
            <Button size="md" variant="primary" iconRight="chevron-up" onClick={() => setOpen(true)} aria-haspopup="dialog">
              Details
            </Button>
          </div>
        </div>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Your estimate"
        className="mx-0 mb-0 mt-auto max-h-[90dvh] w-screen max-w-none rounded-b-none sm:m-auto sm:w-[min(92vw,40rem)] sm:rounded-b-lg"
      >
        <QuoteSummary
          price={price}
          items={items}
          className="border-0 bg-transparent"
          onSend={() => {
            setOpen(false);
            setTimeout(onSend, 60);
          }}
        />
      </Dialog>
    </>
  );
}
