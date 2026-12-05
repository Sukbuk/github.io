import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { content } from '../../content';
import type { QuotePrice, Selection } from '../../engine/pricing';
import { quoteToken } from '../../engine/pricing/ui';
import type { LeadErrors } from '../../engine/leads';
import { features } from '../../engine/react/instances';
import { submitLead } from '../../engine/react/leadPipeline';
import type { SubmitResult } from '../../engine/react/leadPipeline';
import { Button } from '../Button';
import { Field } from '../Field';
import { Icon } from '../Icon';
import { CopyButton } from '../ui/CopyButton';
import { shareUrl } from './quoteContext';

type Delivery = Pick<Extract<SubmitResult, { ok: true }>, 'outcome' | 'handoff'>;

const FIELD_ORDER = ['name', 'email', 'message'] as const;
const FIELD_ID = { name: 'quote-name', email: 'quote-email', message: 'quote-message' } as const;

const nonNegative = (n: number): number => Math.max(0, Math.round(n));

const OUTCOME = {
  sent: { icon: 'circle-check', title: 'Your quote is on its way', body: 'It was delivered with your configuration attached.' },
  prepared: {
    icon: 'mail',
    title: 'One more step: open the prepared message',
    body: 'Your quote is ready to go, but nothing has been sent yet. Open the message below and press send from your own mail or GitHub account.',
  },
  saved: {
    icon: 'info',
    title: 'Saved on this device only',
    body: 'Nothing has been sent. Copy your quote link below and send it to us yourself, or get in touch directly.',
  },
  failed: {
    icon: 'alert',
    title: 'We could not deliver your quote',
    body: 'Nothing was sent. Copy your quote link below and send it to us yourself, or try again.',
  },
} as const;

function Outcome({ result, items, onEdit }: { result: Delivery; items: readonly Selection[]; onEdit: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const copy = OUTCOME[result.outcome];
  const url = result.handoff?.url;
  const reply = result.outcome === 'sent' || result.outcome === 'prepared';

  return (
    <div role="status" className="rounded-lg border border-rule bg-panel p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <Icon name={copy.icon} size={24} className="mt-1 shrink-0 text-accent-ink" />
        <div className="min-w-0">
          <h3 ref={heading} tabIndex={-1} className="text-xl outline-none">{copy.title}</h3>
          <p className="mt-2 text-ink-muted">{copy.body}</p>
        </div>
      </div>

      {url && (
        <div className="mt-5">
          <Button href={url} size="lg" icon="send" target={url.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer">
            Open the prepared message
          </Button>
        </div>
      )}

      <div className="mt-6 border-t border-rule pt-4">
        <p className="spec-label mb-2">What happens next</p>
        <ul className="space-y-2 text-sm">
          {reply && (
            <li className="flex items-start gap-2">
              <Icon name="clock" className="mt-1 shrink-0 text-icon" />
              <span>{content.engine.leads.responseTime}</span>
            </li>
          )}
          {features.booking && (
            <li className="flex items-start gap-2">
              <Icon name="calendar" className="mt-1 shrink-0 text-icon" />
              <span>
                Prefer to talk it through? <Link to="/book">Book a call</Link> and bring this quote.
              </span>
            </li>
          )}
          <li className="flex items-start gap-2">
            <Icon name="link" className="mt-1 shrink-0 text-icon" />
            <span>This link reopens your exact configuration, so you can come back and change it.</span>
          </li>
        </ul>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <CopyButton size="md" label="Copy quote link" done="Link to this quote copied" text={() => shareUrl(items)} />
        <Button variant="ghost" onClick={onEdit}>
          Edit and send again
        </Button>
      </div>
    </div>
  );
}

/** "Send me this quote": the lead form for the quote builder. Validation errors come from the engine, per field. */
export function QuoteSend({ items, price }: { items: readonly Selection[]; price: QuotePrice }) {
  const [form, setForm] = useState({ name: '', email: '', company: '', message: '', website: '' });
  const [errors, setErrors] = useState<LeadErrors>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Delivery | null>(null);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const labels = price.items.map((i) => i.label).join(', ');
    const res = await submitLead(
      {
        name: form.name,
        email: form.email,
        company: form.company || undefined,
        message: form.message.trim() || `Please send me this quote: ${labels}.`,
        interest: items.map((s) => s.packageId),
        fields: {},
        quote: quoteToken(items) ?? undefined,
        estimate: {
          expected: nonNegative(price.oneTime.expected),
          low: nonNegative(price.oneTime.low),
          high: nonNegative(price.oneTime.high),
          mrr: nonNegative(price.monthly),
        },
        website: form.website,
      },
      { source: 'website-quote' },
    );
    setBusy(false);
    if (res.ok) {
      setErrors({});
      setResult(res);
      return;
    }
    // The honeypot tripped: behave as if it worked and keep nothing.
    if (res.errors.website) {
      setResult({ outcome: 'saved' });
      return;
    }
    setErrors(res.errors);
    const first = FIELD_ORDER.find((key) => res.errors[key]);
    if (first) document.getElementById(FIELD_ID[first])?.focus();
  };

  if (result) return <Outcome result={result} items={items} onEdit={() => setResult(null)} />;

  return (
    <form onSubmit={submit} noValidate className="rounded-lg border border-rule bg-panel p-5 sm:p-6">
      <p className="text-sm text-ink-muted">
        We will send the quote exactly as configured above, with a link that reopens it. No account and no sales sequence.
      </p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <Field id={FIELD_ID.name} label="Your name" required autoComplete="name" value={form.name} error={errors.name} onChange={(e) => set('name')(e.target.value)} />
        <Field id={FIELD_ID.email} label="Email" type="email" required autoComplete="email" inputMode="email" value={form.email} error={errors.email} onChange={(e) => set('email')(e.target.value)} />
        <Field label="Company" hint="Optional" autoComplete="organization" value={form.company} onChange={(e) => set('company')(e.target.value)} />
        <Field
          multiline
          rows={3}
          id={FIELD_ID.message}
          label="Anything we should know"
          hint="Optional. Leave it blank and we will send the quote as it stands."
          className="sm:col-span-2"
          value={form.message}
          error={errors.message}
          onChange={(e) => set('message')(e.target.value)}
        />
      </div>

      {/* Honeypot: invisible to people, tempting to bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set('website')(e.target.value)} />
        </label>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" icon="send" loading={busy}>
          {busy ? 'Sending' : 'Send me this quote'}
        </Button>
        <p className="text-sm text-ink-muted">{content.engine.leads.responseTime}</p>
      </div>
    </form>
  );
}
