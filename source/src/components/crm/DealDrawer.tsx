import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { content } from '../../content';
import { formatDate, formatMoney } from '../../engine/pricing';
import { crmStore, dispatch, undoCrm } from '../../engine/react/crmStore';
import { dealView, stageOf, weightedValue, type DealView } from '../../engine/crm';
import { CRM_PATHS, formatPercent, formatStamp, parseDealEdit, relativeTime, telUrl, type DealEditInput } from '../../engine/crm/ui';
import { Button } from '../Button';
import { Field } from '../Field';
import { Icon } from '../Icon';
import { Dialog } from '../ui/Dialog';
import { toast } from '../ui/Toast';
import { Callout, Figure, IconButton, SelectField, StageChip } from './bits';
import { ConfirmDialog } from './ConfirmDialog';
import { useCrm } from './context';
import { useFocusFirstInvalid } from './hooks';
import { ActivitySection, DraftSection, DrawerSection, QuoteSection, ScoreSection } from './DrawerSections';
import { TaskAddForm, TaskRow } from './TaskParts';

export function DealDrawer() {
  const { activeDealId, state, closeDeal } = useCrm();
  const view = activeDealId ? dealView(state, activeDealId) : null;

  // A shared link can carry a deal this browser does not have, and a deleted deal leaves its id in the address.
  useEffect(() => {
    if (activeDealId && !view) closeDeal();
  }, [activeDealId, view, closeDeal]);

  return (
    <Dialog open={view !== null} onClose={closeDeal} title={view ? `Deal: ${view.deal.title}` : 'Deal'} hideTitle placement="right">
      {view && <DrawerBody key={view.deal.id} view={view} />}
    </Dialog>
  );
}

function DrawerBody({ view }: { view: DealView }) {
  const { crm, now, closeDeal, requestMove } = useCrm();
  const { deal, account, contact, activities, tasks } = view;
  const stage = stageOf(crm, deal.stage);
  const weighted = weightedValue(deal, stage);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const archive = () => {
    const nextArchived = !deal.archived;
    dispatch({ type: 'deal/archive', id: deal.id, archived: nextArchived });
    toast(nextArchived ? `${deal.title} archived` : `${deal.title} restored`, { action: { label: 'Undo', run: undoCrm } });
  };

  const remove = () => {
    setConfirmDelete(false);
    const next = dispatch({ type: 'deal/delete', id: deal.id });
    if (next.deals.some((d) => d.id === deal.id)) {
      toast('The deal could not be deleted.', { tone: 'error' });
      return;
    }
    toast(`${deal.title} deleted`, { action: { label: 'Undo', run: undoCrm } });
  };

  return (
    <>
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-rule bg-panel px-5 py-3">
        <div className="min-w-0">
          <p className="spec-label">Deal</p>
          <h2 className="break-words text-lg font-semibold leading-snug">{deal.title}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <StageChip stage={stage} />
            <span>{account.name}</span>
            {deal.archived && <span className="font-mono text-xs font-medium text-warn-ink">Archived</span>}
          </p>
        </div>
        <IconButton icon="x" label="Close deal" onClick={closeDeal} />
      </header>

      <dl className="grid grid-cols-3 gap-4 px-5 py-4">
        <Figure label="Value">{formatMoney(deal.value)}</Figure>
        <Figure label="Weighted">{formatMoney(weighted)}</Figure>
        <Figure label="Touched">
          <span title={formatStamp(deal.touchedAt)}>{relativeTime(deal.touchedAt, now)}</span>
        </Figure>
      </dl>

      {deal.archived && (
        <div className="px-5 pb-4">
          <Callout tone="warn" title="This deal is archived">
            It is hidden from the pipeline, dashboard and reports. Restore it below to bring it back.
          </Callout>
        </div>
      )}

      <section aria-label="Stage" className="space-y-3 border-t border-rule px-5 py-5">
        <SelectField
          label="Stage"
          value={deal.stage}
          onChange={(id) => requestMove(deal.id, id)}
          options={crm.stages.map((s) => ({ value: s.id, label: s.label }))}
          hint={stage ? `${stage.hint} Stage probability ${formatPercent(stage.probability)}; the weighted value above uses it.` : undefined}
        />
        {stage?.kind === 'lost' && <LostReason dealId={deal.id} current={deal.lostReason ?? ''} />}
        {stage?.kind === 'won' && deal.closedAt && <p className="text-sm text-success-ink">Won {formatDate(deal.closedAt.slice(0, 10))}.</p>}
      </section>

      <DealEditForm
        key={[deal.title, deal.value, deal.mrr, deal.expectedClose, deal.score, deal.summary].join('\u0000')}
        dealId={deal.id}
        initial={{
          title: deal.title,
          value: String(deal.value),
          mrr: String(deal.mrr),
          expectedClose: deal.expectedClose ?? '',
          score: String(deal.score),
          summary: deal.summary,
        }}
      />

      <ScoreSection deal={deal} />

      <DrawerSection title="Contact" subtitle={account.name}>
        <dl className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="spec-label">Name</dt>
            <dd className="mt-0.5">
              {contact.name}
              {contact.title && <span className="text-ink-muted">, {contact.title}</span>}
            </dd>
          </div>
          <div>
            <dt className="spec-label">Email</dt>
            <dd className="mt-0.5 break-all">
              <a href={`mailto:${contact.email}`} className="text-accent-ink underline underline-offset-2">
                {contact.email}
              </a>
            </dd>
          </div>
          {contact.phone && (
            <div>
              <dt className="spec-label">Phone</dt>
              <dd className="mt-0.5">
                <a href={telUrl(contact.phone)} className="font-mono text-accent-ink underline underline-offset-2">
                  {contact.phone}
                </a>
              </dd>
            </div>
          )}
          <div>
            <dt className="spec-label">Account</dt>
            <dd className="mt-0.5 text-ink-muted">{[account.industry, account.size, account.location].filter(Boolean).join(', ') || 'No details'}</dd>
          </div>
        </dl>
        <Button to={`${CRM_PATHS.accounts}?account=${encodeURIComponent(account.id)}`} variant="ghost" iconRight="arrow-right" className="mt-2 -ml-3">
          Edit contact and account
        </Button>
      </DrawerSection>

      <DrawerSection title="Tasks" subtitle={tasks.length === 0 ? 'No tasks for this deal.' : `${tasks.filter((t) => !t.done).length} open of ${tasks.length}.`}>
        {tasks.length > 0 && (
          <ul className="mb-4">
            {tasks.map((t) => (
              <TaskRow key={t.id} task={t} now={now} />
            ))}
          </ul>
        )}
        <TaskAddForm dealId={deal.id} />
      </DrawerSection>

      <ActivitySection dealId={deal.id} activities={activities} />
      <QuoteSection deal={deal} />
      <DraftSection deal={deal} contactName={contact.name} contactEmail={contact.email} accountName={account.name} activities={activities} />

      <DrawerSection title="Archive or delete" subtitle="Archive hides the deal and keeps its history. Delete removes it, its tasks and its activity.">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={deal.archived ? 'refresh' : 'folder'} onClick={archive}>
            {deal.archived ? 'Restore deal' : 'Archive deal'}
          </Button>
          <Button variant="secondary" icon="trash" className="border-error-ink text-error-ink hover:border-error-ink" onClick={() => setConfirmDelete(true)}>
            Delete deal
          </Button>
        </div>
        <p className="mt-3 flex items-start gap-1.5 text-sm text-ink-muted">
          <Icon name="info" className="mt-0.5 shrink-0" />
          <span>
            Both can be undone from the toast or with Ctrl+Z. Your data lives only in this browser; see{' '}
            <Link to={CRM_PATHS.settings} className="text-accent-ink underline underline-offset-2">
              Settings
            </Link>{' '}
            to export a backup.
          </span>
        </p>
      </DrawerSection>

      <div className="pb-safe" />

      <ConfirmDialog open={confirmDelete} title="Delete this deal?" confirmLabel="Delete deal" danger onConfirm={remove} onCancel={() => setConfirmDelete(false)}>
        <p>
          <strong>{deal.title}</strong> will be removed together with {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'} and {activities.length}{' '}
          {activities.length === 1 ? 'activity entry' : 'activity entries'}.
        </p>
        <p className="text-ink-muted">You can undo this straight afterwards. Archiving keeps the history instead.</p>
      </ConfirmDialog>
    </>
  );
}

function LostReason({ dealId, current }: { dealId: string; current: string }) {
  const { crm } = useCrm();
  const options = crm.lostReasons.includes(current) || current === '' ? crm.lostReasons : [current, ...crm.lostReasons];
  const change = (reason: string) => {
    const next = dispatch({ type: 'deal/update', id: dealId, patch: { lostReason: reason } });
    if (next.deals.find((d) => d.id === dealId)?.lostReason !== reason) toast('The reason could not be changed.', { tone: 'error' });
  };
  return <SelectField label="Lost reason" value={current} onChange={change} options={options.map((r) => ({ value: r, label: r }))} />;
}

function DealEditForm({ dealId, initial }: { dealId: string; initial: DealEditInput }) {
  const [form, setForm] = useState<DealEditInput>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof DealEditInput, string>>>({});
  const [attempt, setAttempt] = useState(0);
  const ref = useRef<HTMLFormElement>(null);
  useFocusFirstInvalid(ref, attempt);

  const dirty = (Object.keys(initial) as (keyof DealEditInput)[]).some((k) => form[k] !== initial[k]);
  const set = (key: keyof DealEditInput, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = parseDealEdit(form);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      setAttempt((n) => n + 1);
      return;
    }
    const before = crmStore.get();
    const next = dispatch({ type: 'deal/update', id: dealId, patch: parsed.value });
    if (next === before) {
      toast('Nothing changed.');
      return;
    }
    toast('Deal saved', { tone: 'success', action: { label: 'Undo', run: undoCrm } });
  };

  return (
    <form ref={ref} onSubmit={submit} noValidate aria-label="Edit deal" className="space-y-4 border-t border-rule px-5 py-5">
      <h3 className="text-base font-semibold">Details</h3>
      <Field label="Title" required value={form.title} onChange={(e) => set('title', e.target.value)} error={errors.title} autoComplete="off" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Value" inputMode="decimal" value={form.value} onChange={(e) => set('value', e.target.value)} error={errors.value} hint="One-time value, for example 12000 or 12k." autoComplete="off" />
        <Field label="Monthly value" inputMode="decimal" value={form.mrr} onChange={(e) => set('mrr', e.target.value)} error={errors.mrr} hint="Counts toward monthly revenue once won." autoComplete="off" />
        <Field label="Expected close" type="date" value={form.expectedClose} onChange={(e) => set('expectedClose', e.target.value)} error={errors.expectedClose} hint="Clear it to remove the date." />
        <Field label="Lead score" inputMode="numeric" value={form.score} onChange={(e) => set('score', e.target.value)} error={errors.score} hint={`0 to 100. Hot from ${content.crm.scoring.hot}, warm from ${content.crm.scoring.warm}.`} autoComplete="off" />
      </div>
      <Field multiline rows={4} label="Notes" value={form.summary} onChange={(e) => set('summary', e.target.value)} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" icon="save" disabled={!dirty}>
          Save changes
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
