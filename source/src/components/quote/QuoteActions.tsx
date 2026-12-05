import { content } from '../../content';
import { proposalText } from '../../engine/pricing';
import type { QuotePrice, Selection } from '../../engine/pricing';
import { track } from '../../engine/react/instances';
import { Button } from '../Button';
import { CopyButton } from '../ui/CopyButton';
import { shareUrl } from './quoteContext';

/** Send, share, copy and print. Share and copy are what a buyer does before a second person has to say yes. */
export function QuoteActions({ items, price, onSend }: { items: readonly Selection[]; price: QuotePrice; onSend: () => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 print:hidden">
      <Button onClick={onSend} icon="send" className="sm:col-span-2 lg:col-span-1 xl:col-span-2">
        Send me this quote
      </Button>
      <CopyButton
        size="md"
        label="Copy share link"
        done="Link to this quote copied"
        text={() => {
          track('quote-shared');
          return shareUrl(items);
        }}
      />
      <CopyButton
        size="md"
        label="Copy proposal text"
        done="Proposal text copied"
        text={() => proposalText(content.pricing, { items: [...items] }, price, { brand: content.site.name })}
      />
      <Button variant="secondary" icon="download" onClick={() => window.print()} className="sm:col-span-2 lg:col-span-1 xl:col-span-2">
        Print or save as PDF
      </Button>
    </div>
  );
}
