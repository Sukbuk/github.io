import { useDeferredValue, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { cx } from '../../lib/cx';
import { content } from '../../content';
import type { InboxLead } from '../../engine/crm';
import { dispatch, undoCrm } from '../../engine/react/crmStore';
import { CRM_PATHS, describeTransport, formatAge, mailtoUrl, plural, previewTokens, relativeTime, slaClock, type TokenPreview } from '../../engine/crm/ui';
import { formatMoney } from '../../engine/pricing';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { toast } from '../../components/ui/Toast';
import { BandChip, Callout, Card, EmptyState, PageTitle } from '../../components/crm/bits';
import { useCrm } from '../../components/crm/context';

const sourceLabel = (sources: readonly { id: string; label: string }[], id: string) => sources.find((s) => s.id === id)?.label ?? id;

const interestLabel = (id: string): string =>
  content.pricing.packages.find((p) => p.id === id)?.label ?? content.tracks.find((t) => t.id === id)?.label ?? id;

export default function Inbox() {
  const { state, crm, now } = useCrm();
  const [showHandled, setShowHandled] = useState(false);

  const { fresh, handled } = useMemo(() => {
    const byReceived = (a: InboxLead, b: InboxLead) => a.receivedAt.localeCompare(b.receivedAt);
    return {
      fresh: state.inbox.filter((i) => i.status === 'new').sort(byReceived),
      handled: state.inbox.filter((i) => i.status !== 'new').sort((a, b) => byReceived(b, a)),
    };
  }, [state.inbox]);

  const limit = crm.service.firstReplyHours;
  const overdue = fresh.filter((i) => slaClock(i.receivedAt, now, limit).breached).length;
  const visible = showHandled ? [...fresh, ...handled] : fresh;

  return (
    <>
      <PageTitle
        title="Inbox"
        description={`New leads from the website forms. The first-reply target is ${plural(limit, 'hour')}; the clock starts when the lead reaches this inbox.`}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p role="status" aria-live="polite" className="text-sm text-ink-muted">
              <span className="font-mono tabular-nums text-ink">{fresh.length}</span> new {fresh.length === 1 ? 'lead' : 'leads'}
              {overdue > 0 && (
                <>
                  , <span className="font-medium text-error-ink">{overdue} past the reply target</span>
                </>
              )}
              .
            </p>
            {handled.length > 0 && (
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={showHandled} onChange={(e) => setShowHandled(e.target.checked)} className="size-5 accent-accent" />
                Show {handled.length} handled
              </label>
            )}
          </div>

          {visible.length === 0 ? (
            <EmptyState
              icon="inbox"
              title="The inbox is empty"
              actions={
                <>
                  <Button variant="secondary" to="/contact" icon="message">
                    Open the contact form
                  </Button>
                  <Button variant="secondary" to="/quote" icon="calculator">
                    Open the quote builder
                  </Button>
                </>
              }
            >
              <p>
                A lead submitted from this browser appears here straight away. A lead that arrives by email or as a GitHub issue carries a token: paste that text into
                the Paste lead tokens panel to import it.
              </p>
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {visible.map((entry) => (
                <LeadCard key={entry.lead.id} entry={entry} />
              ))}
            </ul>
          )}
        </div>

        <aside className="min-w-0 space-y-4">
          <PasteTokens />
          <Transports />
        </aside>
      </div>
    </>
  );
}

// ---- One lead ----

function SlaChip({ receivedAt, now, limit }: { receivedAt: string; now: Date; limit: number }) {
  const clock = slaClock(receivedAt, now, limit);
  const tight = !clock.breached && clock.remainingHours < limit / 4;
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono text-xs font-medium leading-5',
        clock.breached ? 'bg-error/10 text-error-ink' : tight ? 'bg-warn/15 text-warn-ink' : 'border border-rule text-ink-muted',
      )}
    >
      <Icon name={clock.breached ? 'alert' : 'timer'} />
      {clock.label}
    </span>
  );
}

function LeadCard({ entry }: { entry: InboxLead }) {
  const { crm, now, openDeal } = useCrm();
  const { lead } = entry;
  const isNew = entry.status === 'new';
  const limit = crm.service.firstReplyHours;
  const first = lead.name.trim().split(/\s+/)[0] || 'there';
  const reply = mailtoUrl(lead.email, { subject: 'Re: your enquiry', body: `Hi ${first},\n\n` });
  const estimate = lead.estimate;

  const create = () => {
    const next = dispatch({ type: 'lead/import', leadId: lead.id });
    const dealId = next.inbox.find((i) => i.lead.id === lead.id)?.dealId;
    if (!dealId) {
      toast('That lead could not be converted. It may already have been handled.', { tone: 'error' });
      return;
    }
    toast(`Created a deal from ${lead.name}`, { tone: 'success', action: { label: 'Open deal', run: () => openDeal(dealId) } });
  };
  const dismiss = () => {
    dispatch({ type: 'lead/dismiss', leadId: lead.id });
    toast(`Dismissed ${lead.name}`, { action: { label: 'Undo', run: undoCrm } });
  };

  return (
    <li className={cx('rounded-lg border bg-panel', isNew ? 'border-rule' : 'border-rule opacity-80')}>
      <article aria-label={`Lead from ${lead.name}`} className="p-4">
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <h2 className="text-base font-semibold leading-snug">{lead.name}</h2>
            <p className="text-sm text-ink-muted">
              {lead.company ? `${lead.company} \u00b7 ` : ''}
              <a href={reply} className="text-accent-ink underline underline-offset-2">
                {lead.email}
              </a>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <BandChip band={lead.band} score={lead.score} />
            {isNew ? (
              <SlaChip receivedAt={entry.receivedAt} now={now} limit={limit} />
            ) : (
              <span className="rounded-sm border border-rule px-1.5 py-0.5 font-mono text-xs leading-5 text-ink-muted">{entry.status === 'imported' ? 'Imported' : 'Dismissed'}</span>
            )}
          </div>
        </header>

        <p className="mt-1 font-mono text-xs text-ink-muted">
          {sourceLabel(crm.sources, lead.source)} &middot; received <time dateTime={entry.receivedAt}>{relativeTime(entry.receivedAt, now)}</time>
          {lead.page ? <> &middot; from {lead.page}</> : null}
        </p>

        {lead.message.trim() && <p className="mt-3 whitespace-pre-wrap break-words rounded-sm border border-rule bg-panel-alt p-3 text-sm">{lead.message}</p>}

        <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {estimate && (
            <div>
              <dt className="spec-label">Estimate</dt>
              <dd className="mt-0.5 font-mono text-sm tabular-nums">
                {formatMoney(estimate.expected)}
                <span className="text-ink-muted">
                  {' '}
                  ({formatMoney(estimate.low)} to {formatMoney(estimate.high)})
                </span>
                {estimate.mrr > 0 && <span className="text-ink-muted"> + {formatMoney(estimate.mrr)}/mo</span>}
              </dd>
            </div>
          )}
          {lead.interest.length > 0 && (
            <div>
              <dt className="spec-label">Interested in</dt>
              <dd className="mt-0.5 text-sm">{lead.interest.map(interestLabel).join(', ')}</dd>
            </div>
          )}
        </dl>

        {lead.reasons.length > 0 && (
          <details className="group mt-3">
            <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-medium text-accent-ink">
              <Icon name="chevron-right" className="transition-transform group-open:rotate-90 motion-reduce:transition-none" />
              Why this score ({lead.score})
            </summary>
            <ul className="mt-1 divide-y divide-rule rounded-sm border border-rule text-sm">
              {lead.reasons.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span>{r.label}</span>
                  <span className={cx('font-mono tabular-nums', r.points < 0 ? 'text-error-ink' : 'text-success-ink')}>
                    {r.points > 0 ? '+' : ''}
                    {r.points}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}

        <footer className="mt-3 flex flex-wrap items-center gap-2">
          {isNew && (
            <>
              <Button icon="plus" onClick={create}>
                Create deal
              </Button>
              <Button variant="secondary" href={reply} icon="mail">
                Reply
              </Button>
              <Button variant="ghost" icon="x" onClick={dismiss}>
                Dismiss
              </Button>
            </>
          )}
          {entry.status === 'imported' && entry.dealId && (
            <Button variant="secondary" icon="arrow-right" onClick={() => openDeal(entry.dealId as string)}>
              Open deal
            </Button>
          )}
          {lead.quote && (
            <Link to={`/quote?q=${encodeURIComponent(lead.quote)}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm text-accent-ink underline underline-offset-2">
              <Icon name="calculator" />
              View quote
            </Link>
          )}
        </footer>
      </article>
    </li>
  );
}

// ---- Paste lead tokens ----

function PasteTokens() {
  const { state, crm } = useCrm();
  const id = useId();
  const [text, setText] = useState('');
  const deferred = useDeferredValue(text);
  const previews = useMemo(() => (deferred.trim() === '' ? [] : previewTokens(deferred, state)), [deferred, state]);
  const ready = previews.filter((p) => p.status === 'ready');
  const typed = text.trim() !== '';

  const add = (p: TokenPreview) => {
    if (!p.lead) return;
    const before = state.inbox.length;
    const next = dispatch({ type: 'lead/ingest', lead: p.lead });
    if (next.inbox.length === before) {
      toast('That lead could not be added.', { tone: 'error' });
      return;
    }
    toast(`Added ${p.lead.name} to the inbox`, { tone: 'success', action: { label: 'Undo', run: undoCrm } });
  };
  const addAll = () => {
    let added = 0;
    for (const p of ready) {
      if (!p.lead) continue;
      const before = state.inbox.length + added;
      const next = dispatch({ type: 'lead/ingest', lead: p.lead });
      if (next.inbox.length > before) added += 1;
    }
    toast(`Added ${plural(added, 'lead')} to the inbox`, { tone: added > 0 ? 'success' : 'error' });
  };

  return (
    <Card title="Paste lead tokens" subtitle="For leads that arrived by email or as a GitHub issue.">
      <div className="space-y-3">
        <div>
          <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
            Email or issue text containing a token
          </label>
          <textarea
            id={id}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            spellCheck={false}
            aria-describedby={`${id}-help`}
            placeholder="Paste the whole message. Tokens start with L1."
            className="block w-full rounded-sm border border-rule-strong bg-panel px-3 py-2.5 font-mono text-xs leading-relaxed placeholder:text-ink-muted focus:border-accent-ink"
          />
          <p id={`${id}-help`} className="mt-1.5 text-sm text-ink-muted">
            When a lead is sent by email or GitHub issue, the message carries a text token with the form answers. Several tokens in one paste are fine.
          </p>
        </div>

        <Callout tone="warn" title="Tokens are not signed">
          Anyone can write one. Check the name, email and message in each preview before you add it; nothing is imported until you choose.
        </Callout>

        <div role="status" aria-live="polite">
          {typed && previews.length === 0 && deferred.trim() !== '' && <p className="text-sm text-ink-muted">No lead token found in that text. A token starts with L1.</p>}
          {previews.length > 0 && (
            <p className="text-sm text-ink-muted">
              Found {plural(previews.length, 'token')}: {ready.length} ready to add.
            </p>
          )}
        </div>

        {previews.length > 0 && (
          <ul className="space-y-2">
            {previews.map((p, i) => (
              <PreviewRow key={`${p.token.slice(0, 24)}-${i}`} preview={p} sources={crm.sources} onAdd={() => add(p)} />
            ))}
          </ul>
        )}

        <div className="flex flex-wrap gap-2">
          {ready.length > 1 && (
            <Button icon="plus" onClick={addAll}>
              Add all {ready.length} ready leads
            </Button>
          )}
          {typed && (
            <Button variant="ghost" icon="x" onClick={() => setText('')}>
              Clear
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function PreviewRow({ preview, sources, onAdd }: { preview: TokenPreview; sources: readonly { id: string; label: string }[]; onAdd: () => void }) {
  const { lead, status, problem } = preview;
  return (
    <li className={cx('rounded-sm border p-3 text-sm', status === 'invalid' ? 'border-error-ink bg-error/10' : 'border-rule-strong bg-panel-alt')}>
      {lead ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 break-words font-semibold">
              {lead.name}
              {lead.company ? <span className="font-normal text-ink-muted"> &middot; {lead.company}</span> : null}
            </p>
            <BandChip band={lead.band} score={lead.score} />
          </div>
          <p className="break-all text-ink-muted">{lead.email}</p>
          <p className="mt-0.5 font-mono text-xs text-ink-muted">
            {sourceLabel(sources, lead.source)} &middot; {lead.createdAt.slice(0, 10)}
            {lead.estimate ? <> &middot; {formatMoney(lead.estimate.expected)}</> : null}
          </p>
          {lead.message.trim() && <p className="mt-2 line-clamp-3 whitespace-pre-wrap break-words">{lead.message}</p>}
        </>
      ) : (
        <p className="font-mono text-xs break-all text-ink-muted">{preview.token.slice(0, 40)}...</p>
      )}
      {problem && (
        <p className={cx('mt-2 flex items-start gap-1.5', status === 'invalid' ? 'text-error-ink' : 'text-ink-muted')}>
          <Icon name={status === 'invalid' ? 'alert' : 'info'} className="mt-0.5 shrink-0" />
          <span>{problem}</span>
        </p>
      )}
      {status === 'ready' && lead && (
        <Button className="mt-3" icon="plus" onClick={onAdd}>
          Add {lead.name} to inbox
        </Button>
      )}
    </li>
  );
}

// ---- How leads arrive ----

function Transports() {
  const leads = content.engine.leads;
  return (
    <Card title="How leads reach this console" subtitle="From the site configuration.">
      <ul className="space-y-3 text-sm">
        {leads.transports.map((t, i) => {
          const d = describeTransport(t.type);
          return (
            <li key={`${t.type}-${i}`} className="flex items-start gap-2">
              <Icon name={t.type === 'local' ? 'database' : t.type === 'github-issue' ? 'git-branch' : t.type === 'webhook' ? 'globe' : 'mail'} className="mt-0.5 shrink-0 text-icon" />
              <div>
                <p className="font-semibold">{d.label}</p>
                <p className="text-ink-muted">{d.detail}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 border-t border-rule pt-3 text-sm text-ink-muted">
        What the contact form tells visitors: &ldquo;{leads.responseTime}&rdquo; The reply clock above starts when a lead lands in this inbox, so a lead that sat in an email
        inbox first has already used some of its {formatAge(content.crm.service.firstReplyHours)}. Converted leads continue in the{' '}
        <Link to={CRM_PATHS.pipeline} className="text-accent-ink underline underline-offset-2">
          pipeline
        </Link>
        .
      </p>
    </Card>
  );
}
