import { useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { content } from '../../content';
import { crmStore, dispatch, undoCrm } from '../../engine/react/crmStore';
import type { Activity, ActivityType, Deal } from '../../engine/crm';
import {
  extractQuoteToken,
  followUpDraft,
  formatStamp,
  mailtoUrl,
  plural,
  quoteLink,
  quoteView,
  relativeTime,
  scoreExplanation,
} from '../../engine/crm/ui';
import { Button } from '../Button';
import { Field } from '../Field';
import { Icon, type IconName } from '../Icon';
import { CopyButton } from '../ui/CopyButton';
import { toast } from '../ui/Toast';
import { BandChip, Callout, ChoiceChips } from './bits';
import { useCrm } from './context';

export function DrawerSection({ title, subtitle, actions, children }: { title: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="border-t border-rule px-5 py-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id={id} className="text-base font-semibold">
            {title}
          </h3>
          {subtitle && <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

// ---- Why this score ----

export function ScoreSection({ deal }: { deal: Deal }) {
  const { state, crm } = useCrm();
  const why = useMemo(() => scoreExplanation(deal, state, crm), [deal, state, crm]);
  const source = crm.sources.find((s) => s.id === deal.source)?.label ?? deal.source;
  const track = content.tracks.find((t) => t.id === deal.track)?.label ?? deal.track;
  return (
    <DrawerSection title="Why this score" subtitle={`Arrived from ${source}, track ${track}.`} actions={<BandChip band={why.band} score={why.score} />}>
      <p className="text-sm text-ink-muted">{why.summary}</p>
      {why.recorded ? (
        <ul className="mt-3 divide-y divide-rule rounded-sm border border-rule">
          {why.reasons.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span>{r.label}</span>
              <span className="font-mono tabular-nums text-ink-muted">{r.points > 0 ? `+${r.points}` : r.points}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-ink-muted">
          No scoring reasons were recorded for this deal. Reasons are saved only when a lead arrives through the website forms or a pasted lead token.
        </p>
      )}
    </DrawerSection>
  );
}

// ---- Activity ----

const LOGGABLE: { value: Extract<ActivityType, 'note' | 'call' | 'email' | 'meeting'>; label: string; icon: IconName }[] = [
  { value: 'note', label: 'Note', icon: 'pencil' },
  { value: 'call', label: 'Call', icon: 'phone' },
  { value: 'email', label: 'Email', icon: 'mail' },
  { value: 'meeting', label: 'Meeting', icon: 'video' },
];

const ACTIVITY_ICON: Record<ActivityType, IconName> = {
  note: 'pencil',
  call: 'phone',
  email: 'mail',
  meeting: 'video',
  quote: 'calculator',
  system: 'history',
};

const ACTIVITY_LABEL: Record<ActivityType, string> = {
  note: 'Note',
  call: 'Call',
  email: 'Email',
  meeting: 'Meeting',
  quote: 'Quote',
  system: 'System',
};

const TIMELINE_PREVIEW = 8;

export function ActivitySection({ dealId, activities }: { dealId: string; activities: readonly Activity[] }) {
  const { now } = useCrm();
  const [kind, setKind] = useState<(typeof LOGGABLE)[number]['value']>('note');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [all, setAll] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const radios = useId();

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (text.trim() === '') {
      setError('Write what happened first.');
      area.current?.querySelector('textarea')?.focus();
      return;
    }
    const count = crmStore.get().activities.length;
    const next = dispatch({ type: 'activity/add', dealId, kind, text: text.trim() });
    if (next.activities.length === count) {
      setError('The activity could not be saved.');
      return;
    }
    setText('');
    setError('');
    toast(`${ACTIVITY_LABEL[kind]} logged`, { tone: 'success', action: { label: 'Undo', run: undoCrm } });
  };

  const shown = all ? activities : activities.slice(0, TIMELINE_PREVIEW);

  return (
    <DrawerSection title="Activity" subtitle={activities.length === 0 ? 'Nothing logged yet.' : `${plural(activities.length, 'entry', 'entries')}, newest first.`}>
      <form onSubmit={submit} noValidate className="space-y-3">
        <ChoiceChips legend="Log a" name={`${radios}-kind`} value={kind} onChange={setKind} options={LOGGABLE} />
        <div ref={area}>
          <Field
            multiline
            rows={3}
            label="What happened"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError('');
            }}
            error={error}
          />
        </div>
        <Button type="submit" icon="plus">
          Log {ACTIVITY_LABEL[kind].toLowerCase()}
        </Button>
      </form>

      {shown.length > 0 && (
        <ol className="mt-5 space-y-0 border-l border-rule-strong pl-4">
          {shown.map((a) => (
            <li key={a.id} className="relative pb-4 last:pb-0">
              <span aria-hidden className="absolute -left-[1.6875rem] top-0.5 inline-flex size-5 items-center justify-center rounded-sm border border-rule-strong bg-panel text-icon">
                <Icon name={ACTIVITY_ICON[a.type]} />
              </span>
              <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-ink-muted">
                <span className="font-semibold text-ink">{ACTIVITY_LABEL[a.type]}</span>
                <time dateTime={a.at} title={formatStamp(a.at)} className="font-mono">
                  {relativeTime(a.at, now)}
                </time>
              </p>
              <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{a.text}</p>
            </li>
          ))}
        </ol>
      )}
      {activities.length > TIMELINE_PREVIEW && (
        <Button variant="ghost" className="mt-2" onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer' : `Show all ${activities.length}`}
        </Button>
      )}
    </DrawerSection>
  );
}

// ---- Quote ----

export function QuoteSection({ deal }: { deal: Deal }) {
  const { now } = useCrm();
  const [paste, setPaste] = useState('');
  const [error, setError] = useState('');
  const view = useMemo(
    () => (deal.quote ? quoteView(deal.quote, content.pricing, content.process, content.engine.capacity.nextStart, now) : null),
    [deal.quote, now],
  );

  const attach = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const token = extractQuoteToken(paste, content.pricing);
    if (!token) {
      setError('That is not a quote this site can read. Paste the link or code from the quote page.');
      return;
    }
    const next = dispatch({ type: 'deal/update', id: deal.id, patch: { quote: token } });
    if (next.deals.find((d) => d.id === deal.id)?.quote !== token) {
      setError('The quote could not be attached.');
      return;
    }
    setPaste('');
    setError('');
    toast('Quote attached', { tone: 'success', action: { label: 'Undo', run: undoCrm } });
  };

  const detach = () => {
    dispatch({ type: 'deal/update', id: deal.id, patch: { quote: null } });
    toast('Quote removed', { action: { label: 'Undo', run: undoCrm } });
  };

  return (
    <DrawerSection
      title="Quote"
      subtitle={deal.quote ? 'Priced again with the current rates when you open it.' : 'No quote is linked to this deal.'}
      actions={
        deal.quote ? (
          <Button variant="ghost" icon="x" onClick={detach}>
            Remove quote
          </Button>
        ) : undefined
      }
    >
      {deal.quote && view && (
        <div className="space-y-3">
          <ul className="divide-y divide-rule rounded-sm border border-rule">
            {view.items.map((item, i) => (
              <li key={i} className="px-3 py-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium">{item.label}</span>
                  <span className="font-mono text-sm tabular-nums">{item.price}</span>
                </div>
                {item.details.length > 0 && <p className="mt-0.5 text-xs text-ink-muted">{item.details.join(', ')}</p>}
              </li>
            ))}
          </ul>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {view.credits.map((c) => (
              <div key={c.label} className="col-span-2 flex justify-between gap-3">
                <dt className="text-ink-muted">{c.label}</dt>
                <dd className="font-mono tabular-nums">-{c.amount}</dd>
              </div>
            ))}
            {view.oneTime && <Line label="One-time" value={view.oneTime} />}
            {view.monthly && <Line label="Monthly" value={view.monthly} />}
            {view.firstYear && <Line label="First year" value={view.firstYear} />}
          </dl>
          {view.hasCustom && <p className="text-sm text-ink-muted">Part of this quote is custom scope and is not priced here.</p>}
          <Button to={quoteLink(deal.quote)} variant="secondary" iconRight="arrow-up-right">
            Open in the quote page
          </Button>
        </div>
      )}

      {deal.quote && !view && (
        <div className="space-y-3">
          <Callout tone="warn" title="This quote cannot be read">
            The package list has changed since it was created, so the code no longer decodes. The code is kept so nothing is lost.
          </Callout>
          <p className="break-all rounded-sm border border-rule bg-panel-alt p-2 font-mono text-xs">{deal.quote}</p>
          <CopyButton text={deal.quote} label="Copy quote code" size="md" />
        </div>
      )}

      {!deal.quote && (
        <form onSubmit={attach} noValidate className="space-y-3">
          <Field
            label="Quote link or code"
            value={paste}
            onChange={(e) => {
              setPaste(e.target.value);
              if (error) setError('');
            }}
            error={error}
            autoComplete="off"
          />
          <p className="text-sm text-ink-muted">
            Build one on the{' '}
            <Link to="/quote" className="text-accent-ink underline underline-offset-2">
              quote page
            </Link>
            , then paste its link here.
          </p>
          <Button type="submit" variant="secondary" icon="link">
            Attach quote
          </Button>
        </form>
      )}
    </DrawerSection>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="col-span-2 flex justify-between gap-3 font-medium">
      <dt>{label}</dt>
      <dd className="font-mono tabular-nums">{value}</dd>
    </div>
  );
}

// ---- Follow-up email ----

export function DraftSection({ deal, contactName, contactEmail, accountName, activities }: {
  deal: Deal;
  contactName: string;
  contactEmail: string;
  accountName: string;
  activities: readonly Activity[];
}) {
  const { now } = useCrm();
  const draft = useMemo(() => {
    const last = activities.find((a) => a.type === 'email' || a.type === 'call' || a.type === 'meeting' || a.type === 'quote');
    const quote = deal.quote ? quoteView(deal.quote, content.pricing, content.process, content.engine.capacity.nextStart, now) : null;
    return followUpDraft({
      contactName,
      accountName,
      dealTitle: deal.title,
      lastTouch: last ? { kind: last.type, at: last.at } : undefined,
      quoteLabels: quote?.items.map((i) => i.label),
      sender: content.site.name,
    });
  }, [deal.quote, deal.title, contactName, accountName, activities, now]);

  const full = `Subject: ${draft.subject}\n\n${draft.body}`;
  return (
    <DrawerSection title="Follow-up draft" subtitle="Built only from this record. Read it before you send.">
      <p className="spec-label">Subject</p>
      <p className="mb-2 text-sm">{draft.subject}</p>
      <label htmlFor={`${deal.id}-draft`} className="spec-label">
        Message
      </label>
      <textarea
        id={`${deal.id}-draft`}
        readOnly
        rows={9}
        value={draft.body}
        className="mt-1 block w-full rounded-sm border border-rule-strong bg-panel-alt p-3 font-mono text-xs leading-relaxed"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton text={full} label="Copy draft" size="md" />
        <Button href={mailtoUrl(contactEmail, draft)} variant="secondary" icon="mail">
          Open in email app
        </Button>
      </div>
    </DrawerSection>
  );
}
