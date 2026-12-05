import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { CapacityBadge } from '../components/CapacityBadge';
import { Field } from '../components/Field';
import { Icon } from '../components/Icon';
import { Panel } from '../components/Panel';
import { SpecList, SpecRow } from '../components/SpecRow';
import { CopyButton } from '../components/ui/CopyButton';
import { PageHero } from '../components/ui/PageHero';
import { Segmented } from '../components/ui/Segmented';
import { content } from '../content';
import type { LeadErrors } from '../engine/leads';
import { features } from '../engine/react/instances';
import { submitLead, type SubmitResult } from '../engine/react/leadPipeline';
import { cx } from '../lib/cx';

const { site, engine } = content;
const tel = site.phone.replace(/[^\d+]/g, '');
const FIELD_ORDER = ['name', 'email', 'phone', 'message'] as const;

type Values = { name: string; email: string; company: string; phone: string; message: string; website: string };
const EMPTY: Values = { name: '', email: '', company: '', phone: '', message: '', website: '' };

type Sent = Extract<SubmitResult, { ok: true }>;

function Outcome({ sent, message }: { sent: Sent; message: string }) {
  const { outcome, handoff } = sent;
  const reply = engine.leads.responseTime;
  const tone = outcome === 'failed' ? 'border-error-ink' : outcome === 'saved' ? 'border-warn-ink' : 'border-success-ink';
  return (
    <Panel tabIndex={-1} role="status" className={cx('mb-8 border-2 outline-none', tone)} id="contact-outcome">
      {outcome === 'sent' && (
        <>
          <h2 className="flex items-center gap-2 text-xl"><Icon name="mail-check" className="text-success-ink" />Message sent</h2>
          <p className="mt-2 text-ink-muted">{reply}</p>
        </>
      )}
      {outcome === 'prepared' && handoff?.url && (
        <>
          <h2 className="flex items-center gap-2 text-xl"><Icon name="send" className="text-success-ink" />One more step to send it</h2>
          <p className="mt-2 text-ink-muted">
            Your message is ready but has not been sent yet. Open the draft in your email app and press send.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button href={handoff.url} icon="mail" size="lg">Open the email draft</Button>
            <CopyButton text={message} label="Copy the message" />
          </div>
          <p className="mt-3 text-sm text-ink-muted">If nothing opens, write to {site.email}. {reply}</p>
        </>
      )}
      {outcome === 'saved' && (
        <>
          <h2 className="flex items-center gap-2 text-xl"><Icon name="info" className="text-warn-ink" />Saved in this browser only</h2>
          <p className="mt-2 text-ink-muted">
            This site is not connected to a mailbox, so nothing has reached anyone yet. Please write to{' '}
            <a href={`mailto:${site.email}`} className="font-semibold text-accent-ink">{site.email}</a>.
          </p>
        </>
      )}
      {outcome === 'failed' && (
        <>
          <h2 className="flex items-center gap-2 text-xl"><Icon name="warning" className="text-error-ink" />That did not go through</h2>
          <p className="mt-2 text-ink-muted">
            Your message is still in the form. Try again, or write to{' '}
            <a href={`mailto:${site.email}`} className="font-semibold text-accent-ink">{site.email}</a>.
          </p>
        </>
      )}
      {features.booking && outcome !== 'failed' && (
        <p className="mt-4 text-sm">
          Would a call be faster? <Link to="/book" className="font-semibold text-accent-ink">Book a time</Link>.
        </p>
      )}
    </Panel>
  );
}

export default function Contact() {
  const [params] = useSearchParams();
  const pkgId = params.get('pkg');
  const prefilled = (() => {
    const pkg = pkgId ? content.packageById(pkgId) : undefined;
    return pkg ? content.trackOfPackage(pkg).id : params.get('track');
  })();

  const [values, setValues] = useState<Values>(EMPTY);
  const [interest, setInterest] = useState<string[]>(() => (prefilled && content.trackById(prefilled) ? [prefilled] : []));
  const [fields, setFields] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<LeadErrors>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const onChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setValues((p) => ({ ...p, [name]: value }));
    if (errors[name as keyof LeadErrors]) setErrors((p) => ({ ...p, [name]: undefined }));
    setSent(null);
  };
  const toggleInterest = (id: string) =>
    setInterest((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const result = await submitLead(
      { ...values, interest, fields: Object.fromEntries(Object.entries(fields).filter(([, v]) => v)) },
      { source: 'website-contact' },
    );
    setBusy(false);
    if (!result.ok) {
      setErrors(result.errors);
      const first = FIELD_ORDER.find((k) => result.errors[k]);
      if (first) document.getElementById(`contact-${first}`)?.focus();
      return;
    }
    setErrors({});
    setSent(result);
    if (result.outcome !== 'failed' && result.outcome !== 'prepared') {
      setValues(EMPTY);
      setInterest([]);
      setFields({});
    }
    requestAnimationFrame(() => document.getElementById('contact-outcome')?.focus());
  };

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Start a conversation"
        lede={`Tell us what you are trying to achieve and by when. ${engine.leads.responseTime}`}
      />

      <div className="container-base grid gap-10 py-12 md:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-14">
        <section aria-labelledby="form-heading">
          {sent && <Outcome sent={sent} message={sent.lead.message} />}
          <h2 id="form-heading" className="mb-8 text-2xl">Send a message</h2>
          <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field id="contact-name" name="name" label="Name" required autoComplete="name" value={values.name} onChange={onChange} error={errors.name} />
              <Field id="contact-email" name="email" type="email" label="Email" required autoComplete="email" value={values.email} onChange={onChange} error={errors.email} />
              <Field id="contact-company" name="company" label="Company" autoComplete="organization" value={values.company} onChange={onChange} />
              <Field id="contact-phone" name="phone" type="tel" label="Phone" autoComplete="tel" hint="Optional" value={values.phone} onChange={onChange} error={errors.phone} />
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-medium text-ink">What are you interested in?</legend>
              <div className="flex flex-wrap gap-2">
                {content.tracks.map((t) => (
                  <label
                    key={t.id}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-sm border border-rule-strong bg-panel px-3 py-2 text-sm transition-colors duration-300 ease-standard hover:border-accent has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-on-accent has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus"
                  >
                    <input type="checkbox" className="sr-only" checked={interest.includes(t.id)} onChange={() => toggleInterest(t.id)} />
                    {t.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <Field
              id="contact-message"
              name="message"
              multiline
              label="Message"
              required
              hint="What are you trying to achieve, and by when?"
              value={values.message}
              onChange={onChange}
              error={errors.message}
            />

            {engine.leads.qualifiers.length > 0 && (
              <div className="grid gap-6 border-t border-rule pt-6">
                <p className="text-sm text-ink-muted">Optional. This helps us reply with the right person and the right next step.</p>
                {engine.leads.qualifiers.map((q) => (
                  <Segmented
                    key={q.id}
                    label={q.label}
                    wrap
                    value={fields[q.id] ?? ''}
                    onChange={(v) => setFields((f) => ({ ...f, [q.id]: v === f[q.id] ? '' : v }))}
                    options={q.options.map((o) => ({ value: o.id, label: o.label }))}
                  />
                ))}
              </div>
            )}

            {/* Honeypot: real visitors never see or reach this. */}
            <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={onChange} /></label>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Button type="submit" size="lg" icon="send" loading={busy} className="w-full sm:w-auto">Send message</Button>
              <p className="text-sm text-ink-muted">{engine.leads.responseTime}</p>
            </div>
          </form>
        </section>

        <aside aria-label="Contact details" className="space-y-6">
          <Panel>
            <h2 className="spec-label mb-2">Direct contact</h2>
            <SpecList>
              <SpecRow label="Email" stacked>
                <a href={`mailto:${site.email}`} className="break-all font-semibold text-accent-ink">{site.email}</a>
              </SpecRow>
              <SpecRow label="Phone" stacked>
                <a href={`tel:${tel}`} className="font-semibold text-accent-ink">{site.phone}</a>
              </SpecRow>
              <SpecRow label="Location" stacked>
                {site.location}{site.remote && ' · Remote'}
              </SpecRow>
            </SpecList>
          </Panel>

          {features.booking && (
            <Panel tone="alt">
              <h2 className="spec-label mb-3">Prefer to talk?</h2>
              <CapacityBadge />
              <p className="mt-3 text-sm text-ink-muted">{engine.capacity.detail}</p>
              <Button to="/book" variant="secondary" icon="calendar" className="mt-4 w-full">Book a call</Button>
            </Panel>
          )}

          <Panel>
            <h2 className="spec-label mb-4">Connect online</h2>
            <Button href={site.social.linkedin} target="_blank" rel="noopener noreferrer" variant="secondary" icon="linkedin" iconRight="arrow-up-right" className="w-full">
              LinkedIn<span className="sr-only"> (opens in a new tab)</span>
            </Button>
          </Panel>
        </aside>
      </div>
    </>
  );
}
