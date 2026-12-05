import { useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { cx } from '../../lib/cx';
import { stageOf, type Contact } from '../../engine/crm';
import { crmStore, dispatch, undoCrm } from '../../engine/react/crmStore';
import {
  accountRows,
  parseAccountEdit,
  parseContactEdit,
  plural,
  relativeTime,
  telUrl,
  type AccountEditInput,
  type AccountRow,
  type ContactEditInput,
} from '../../engine/crm/ui';
import { formatMoney } from '../../engine/pricing';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { toast } from '../../components/ui/Toast';
import { EmptyState, Figure, PageTitle, StageChip } from '../../components/crm/bits';
import { useCrm } from '../../components/crm/context';
import { useFocusFirstInvalid } from '../../components/crm/hooks';

export default function Accounts() {
  const { state, crm, now, openQuickAdd } = useCrm();
  const [params] = useSearchParams();
  const wanted = params.get('account');
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(wanted ? [wanted] : []));
  const [seenParam, setSeenParam] = useState(wanted);

  const rows = useMemo(() => accountRows(state, crm, deferred), [state, crm, deferred]);

  // A link with ?account= expands that account; adjusting during render avoids an extra pass through an effect.
  if (seenParam !== wanted) {
    setSeenParam(wanted);
    if (wanted) setOpen((s) => new Set(s).add(wanted));
  }

  useEffect(() => {
    if (!wanted || !state.accounts.some((a) => a.id === wanted)) return;
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(`account-${wanted}`);
      el?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      el?.querySelector<HTMLElement>('button[aria-expanded]')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [wanted, state.accounts]);

  const toggle = (id: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (state.accounts.length === 0) {
    return (
      <>
        <PageTitle title="Accounts" description="Companies, their contacts and linked deals." />
        <EmptyState
          icon="building"
          title="No accounts yet"
          actions={
            <Button icon="plus" onClick={() => openQuickAdd()}>
              Add a deal
            </Button>
          }
        >
          <p>An account is created with its first deal, or when you convert a lead from the Inbox. Add a deal to create one.</p>
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageTitle title="Accounts" description="Companies, their contacts and linked deals. Open an account to edit its details." />

      <div className="mb-3 max-w-xl">
        <label htmlFor="account-search" className="mb-1.5 block text-sm font-medium">
          Search accounts
        </label>
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-icon" />
          <input
            id="account-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Company, contact, email or deal"
            autoComplete="off"
            className="block min-h-11 w-full rounded-sm border border-rule-strong bg-panel py-2 pl-9 pr-3 text-[0.9375rem] placeholder:text-ink-muted focus:border-accent-ink"
          />
        </div>
      </div>

      <p role="status" aria-live="polite" className="mb-3 text-sm text-ink-muted">
        Showing <span className="font-mono tabular-nums text-ink">{rows.length}</span> of <span className="font-mono tabular-nums">{state.accounts.length}</span>{' '}
        {state.accounts.length === 1 ? 'account' : 'accounts'}.
      </p>

      {rows.length === 0 ? (
        <EmptyState
          icon="search"
          title="No accounts match"
          actions={
            <Button variant="secondary" onClick={() => setQuery('')}>
              Clear search
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <AccountCard key={row.account.id} row={row} now={now} expanded={open.has(row.account.id)} onToggle={() => toggle(row.account.id)} />
          ))}
        </ul>
      )}
    </>
  );
}

function AccountCard({ row, now, expanded, onToggle }: { row: AccountRow; now: Date; expanded: boolean; onToggle: () => void }) {
  const { crm, openDeal, openQuickAdd } = useCrm();
  const { account } = row;
  const bodyId = `account-body-${account.id}`;
  const meta = [account.industry, account.location, account.size].filter((v) => v.trim() !== '');

  return (
    <li id={`account-${account.id}`} className="scroll-mt-40 rounded-lg border border-rule bg-panel">
      <h2>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={onToggle}
          className="flex min-h-11 w-full items-start gap-3 rounded-lg px-4 py-3 text-left hover:bg-panel-alt"
        >
          <Icon name="chevron-right" className={cx('mt-1 shrink-0 text-icon transition-transform duration-150 motion-reduce:transition-none', expanded && 'rotate-90')} />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold leading-snug">{account.name}</span>
            <span className="block text-sm text-ink-muted">{meta.length > 0 ? meta.join(' \u00b7 ') : 'No company details yet'}</span>
          </span>
          <span className="hidden shrink-0 text-right font-mono text-xs tabular-nums text-ink-muted sm:block">
            <span className="block">{plural(row.openCount, 'open deal')}</span>
            <span className="block">{formatMoney(row.openValue, { compact: true })} open</span>
          </span>
        </button>
      </h2>

      <div id={bodyId} hidden={!expanded} className="border-t border-rule">
        {expanded && (
          <div className="space-y-6 p-4">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Figure label="Open deals">{row.openCount}</Figure>
              <Figure label="Open value">{formatMoney(row.openValue)}</Figure>
              <Figure label="Won value">{formatMoney(row.wonValue)}</Figure>
              <Figure label="Last touched">{row.lastTouchedAt ? relativeTime(row.lastTouchedAt, now) : '\u2014'}</Figure>
            </dl>

            <section aria-label={`Deals at ${account.name}`}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Deals</h3>
                <Button variant="secondary" size="sm" icon="plus" onClick={() => openQuickAdd({ accountId: account.id })}>
                  Add deal
                </Button>
              </div>
              {row.deals.length === 0 ? (
                <p className="rounded-sm border border-dashed border-rule-strong px-3 py-4 text-sm text-ink-muted">No deals linked to this account.</p>
              ) : (
                <ul className="divide-y divide-rule rounded-sm border border-rule">
                  {row.deals.map((d) => (
                    <li key={d.id}>
                      <button type="button" onClick={() => openDeal(d.id)} className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-panel-alt">
                        <span className="min-w-0 truncate text-sm font-medium">{d.title}</span>
                        <span className="flex shrink-0 items-center gap-2">
                          <StageChip stage={stageOf(crm, d.stage)} />
                          <span className="font-mono text-sm tabular-nums">{formatMoney(d.value, { compact: true })}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-label={`Contacts at ${account.name}`}>
              <h3 className="mb-2 text-sm font-semibold">Contacts</h3>
              {row.contacts.length === 0 ? (
                <p className="text-sm text-ink-muted">No contacts on this account.</p>
              ) : (
                <ul className="space-y-2">
                  {row.contacts.map((c) => (
                    <ContactItem key={c.id} contact={c} />
                  ))}
                </ul>
              )}
            </section>

            <AccountForm
              accountId={account.id}
              initial={{ name: account.name, industry: account.industry, size: account.size, location: account.location }}
            />
          </div>
        )}
      </div>
    </li>
  );
}

function ContactItem({ contact }: { contact: Contact }) {
  const [editing, setEditing] = useState(false);
  return (
    <li className="rounded-sm border border-rule bg-panel-alt p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 text-sm">
          <p className="font-semibold">
            {contact.name}
            {contact.title ? <span className="font-normal text-ink-muted"> &middot; {contact.title}</span> : null}
          </p>
          <p className="break-all">
            <a href={`mailto:${contact.email}`} className="text-accent-ink underline underline-offset-2">
              {contact.email}
            </a>
          </p>
          {contact.phone && (
            <p className="font-mono text-xs">
              <a href={telUrl(contact.phone)} className="text-accent-ink underline underline-offset-2">
                {contact.phone}
              </a>
            </p>
          )}
        </div>
        <Button variant="ghost" size="sm" icon="pencil" aria-expanded={editing} onClick={() => setEditing((v) => !v)}>
          {editing ? 'Close' : `Edit ${contact.name.split(/\s+/)[0] ?? 'contact'}`}
        </Button>
      </div>
      {editing && (
        <ContactForm
          contactId={contact.id}
          initial={{ name: contact.name, title: contact.title, email: contact.email, phone: contact.phone ?? '' }}
          onDone={() => setEditing(false)}
        />
      )}
    </li>
  );
}

function AccountForm({ accountId, initial }: { accountId: string; initial: AccountEditInput }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof AccountEditInput, string>>>({});
  const [attempt, setAttempt] = useState(0);
  const ref = useRef<HTMLFormElement>(null);
  useFocusFirstInvalid(ref, attempt);

  const dirty = (Object.keys(initial) as (keyof AccountEditInput)[]).some((k) => form[k] !== initial[k]);
  const set = (key: keyof AccountEditInput, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = parseAccountEdit(form);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      setAttempt((n) => n + 1);
      return;
    }
    const before = crmStore.get();
    const next = dispatch({ type: 'account/update', id: accountId, patch: parsed.value });
    if (next === before) {
      toast('Nothing changed.');
      return;
    }
    toast('Account saved', { tone: 'success', action: { label: 'Undo', run: undoCrm } });
  };

  return (
    <form ref={ref} onSubmit={submit} noValidate aria-label="Edit account" className="space-y-4 border-t border-rule pt-4">
      <h3 className="text-sm font-semibold">Account details</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company name" required value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} autoComplete="off" />
        <Field label="Industry" value={form.industry} onChange={(e) => set('industry', e.target.value)} autoComplete="off" />
        <Field label="Location" value={form.location} onChange={(e) => set('location', e.target.value)} autoComplete="off" />
        <Field label="Size" value={form.size} onChange={(e) => set('size', e.target.value)} hint="For example 50 to 200 people." autoComplete="off" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" icon="save" disabled={!dirty}>
          Save account
        </Button>
        {dirty && (
          <Button variant="ghost" onClick={() => setForm(initial)}>
            Discard
          </Button>
        )}
      </div>
    </form>
  );
}

function ContactForm({ contactId, initial, onDone }: { contactId: string; initial: ContactEditInput; onDone: () => void }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof ContactEditInput, string>>>({});
  const [attempt, setAttempt] = useState(0);
  const ref = useRef<HTMLFormElement>(null);
  useFocusFirstInvalid(ref, attempt);

  const set = (key: keyof ContactEditInput, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = parseContactEdit(form);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      setAttempt((n) => n + 1);
      return;
    }
    const before = crmStore.get();
    const next = dispatch({ type: 'contact/update', id: contactId, patch: parsed.value });
    if (next === before) {
      onDone();
      return;
    }
    toast('Contact saved', { tone: 'success', action: { label: 'Undo', run: undoCrm } });
    onDone();
  };

  return (
    <form ref={ref} onSubmit={submit} noValidate aria-label="Edit contact" className="mt-3 space-y-4 border-t border-rule pt-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" required value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} autoComplete="off" />
        <Field label="Job title" value={form.title} onChange={(e) => set('title', e.target.value)} autoComplete="off" />
        <Field label="Email" required type="email" value={form.email} onChange={(e) => set('email', e.target.value)} error={errors.email} autoComplete="off" />
        <Field label="Phone" type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} hint="Clear it to remove the number." autoComplete="off" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" icon="save">
          Save contact
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
