import { useMemo, useRef, useState, type FormEvent } from 'react';
import { content } from '../../content';
import { dispatch } from '../../engine/react/crmStore';
import { defaultNewId } from '../../engine/leads';
import { parseNewDeal, type NewDealField, type NewDealInput } from '../../engine/crm/ui';
import { isoDay } from '../../engine/crm';
import { Button } from '../Button';
import { Field } from '../Field';
import { Dialog } from '../ui/Dialog';
import { toast } from '../ui/Toast';
import { Callout, SelectField } from './bits';
import { useCrm, type QuickAddPreset } from './context';
import { useFocusFirstInvalid } from './hooks';

export function QuickAddDialog() {
  const { quickAdd, closeQuickAdd } = useCrm();
  return (
    <Dialog open={quickAdd !== null} onClose={closeQuickAdd} title="Add a deal" className="w-[min(94vw,44rem)]">
      {quickAdd && <QuickAddForm preset={quickAdd} />}
    </Dialog>
  );
}

const NEW = '';

function QuickAddForm({ preset }: { preset: QuickAddPreset }) {
  const { state, crm, now, closeQuickAdd, openDeal } = useCrm();
  const openStages = crm.stages.filter((s) => s.kind === 'open');
  const accounts = useMemo(() => [...state.accounts].sort((a, b) => a.name.localeCompare(b.name)), [state.accounts]);

  const [form, setForm] = useState<NewDealInput>(() => {
    const accountId = state.accounts.some((a) => a.id === preset.accountId) ? (preset.accountId ?? NEW) : NEW;
    const firstContact = state.contacts.find((c) => c.accountId === accountId);
    const stage = openStages.find((s) => s.id === preset.stage) ?? openStages[0];
    return {
      title: '',
      accountId,
      accountName: '',
      industry: '',
      location: '',
      contactId: accountId !== NEW && firstContact ? firstContact.id : NEW,
      contactName: '',
      contactEmail: '',
      contactPhone: '',
      value: '',
      mrr: '',
      source: crm.sources[0]?.id ?? '',
      track: content.tracks[0]?.id ?? '',
      stage: stage?.id ?? '',
      expectedClose: '',
      summary: '',
    };
  });
  const [errors, setErrors] = useState<Partial<Record<NewDealField, string>>>({});
  const [attempt, setAttempt] = useState(0);
  const [failure, setFailure] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  useFocusFirstInvalid(formRef, attempt);

  const set = <K extends NewDealField>(key: K, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const pickAccount = (id: string) => {
    const first = state.contacts.find((c) => c.accountId === id);
    setForm((f) => ({ ...f, accountId: id, contactId: id !== NEW && first ? first.id : NEW }));
    setErrors((e) => ({ ...e, accountId: undefined, contactId: undefined }));
  };

  const existingAccount = form.accountId !== NEW;
  const contactsHere = state.contacts.filter((c) => c.accountId === form.accountId);
  const newContact = !existingAccount || form.contactId === NEW;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const result = parseNewDeal(form, { crm, state, newId: defaultNewId });
    if (!result.ok) {
      setErrors(result.errors);
      setAttempt((n) => n + 1);
      setFailure('');
      return;
    }
    const next = dispatch(result.value.action);
    const id = result.value.dealId;
    if (!next.deals.some((d) => d.id === id)) {
      setFailure('The deal could not be added. Check the details and try again.');
      return;
    }
    closeQuickAdd();
    toast(`Added ${form.title.trim()}`, { tone: 'success', action: { label: 'Open deal', run: () => openDeal(id) } });
  };

  const errorCount = Object.values(errors).filter(Boolean).length;
  const today = isoDay(now);

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-5 p-5">
      <p className="text-sm text-ink-muted">
        Saved in this browser only. Add it here when a lead reaches you outside the website forms, such as a call or a referral.
      </p>

      <Field label="Deal title" required value={form.title} onChange={(e) => set('title', e.target.value)} error={errors.title} autoComplete="off" />

      <fieldset className="space-y-3 rounded-sm border border-rule p-3">
        <legend className="spec-label px-1">Account</legend>
        <SelectField
          label="Account"
          value={form.accountId}
          onChange={pickAccount}
          error={errors.accountId}
          options={[{ value: NEW, label: 'New account' }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]}
        />
        {!existingAccount && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field className="sm:col-span-2" label="Account name" required value={form.accountName} onChange={(e) => set('accountName', e.target.value)} error={errors.accountName} autoComplete="organization" />
            <Field label="Industry" value={form.industry} onChange={(e) => set('industry', e.target.value)} />
            <Field label="Location" value={form.location} onChange={(e) => set('location', e.target.value)} />
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-3 rounded-sm border border-rule p-3">
        <legend className="spec-label px-1">Contact</legend>
        {existingAccount && (
          <SelectField
            label="Contact"
            value={form.contactId}
            onChange={(v) => set('contactId', v)}
            error={errors.contactId}
            options={[{ value: NEW, label: 'New contact' }, ...contactsHere.map((c) => ({ value: c.id, label: `${c.name}, ${c.title}` }))]}
          />
        )}
        {newContact && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Contact name" required value={form.contactName} onChange={(e) => set('contactName', e.target.value)} error={errors.contactName} autoComplete="off" />
            <Field label="Email" required type="email" value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} error={errors.contactEmail} autoComplete="off" />
            <Field label="Phone" type="tel" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} autoComplete="off" />
          </div>
        )}
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Value" inputMode="decimal" placeholder="12000 or 12k" value={form.value} onChange={(e) => set('value', e.target.value)} error={errors.value} hint="One-time value. Leave blank for zero." autoComplete="off" />
        <Field label="Monthly value" inputMode="decimal" placeholder="0" value={form.mrr} onChange={(e) => set('mrr', e.target.value)} error={errors.mrr} hint="Only for care plans and retainers." autoComplete="off" />
        <SelectField label="Stage" value={form.stage} onChange={(v) => set('stage', v)} error={errors.stage} options={openStages.map((s) => ({ value: s.id, label: s.label }))} />
        <SelectField label="Source" value={form.source} onChange={(v) => set('source', v)} error={errors.source} options={crm.sources.map((s) => ({ value: s.id, label: s.label }))} />
        <SelectField label="Track" value={form.track} onChange={(v) => set('track', v)} error={errors.track} options={content.tracks.map((t) => ({ value: t.id, label: t.label }))} />
        <Field label="Expected close" type="date" min={today} value={form.expectedClose} onChange={(e) => set('expectedClose', e.target.value)} error={errors.expectedClose} />
      </div>

      <Field multiline rows={3} label="Notes" value={form.summary} onChange={(e) => set('summary', e.target.value)} hint="What they asked for, in a sentence or two." />

      <div aria-live="polite">
        {errorCount > 0 && <Callout tone="error">Fix {errorCount === 1 ? 'one field' : `${errorCount} fields`} marked above, then add the deal.</Callout>}
        {failure && <Callout tone="error">{failure}</Callout>}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={closeQuickAdd}>
          Cancel
        </Button>
        <Button type="submit" icon="plus">
          Add deal
        </Button>
      </div>
    </form>
  );
}
