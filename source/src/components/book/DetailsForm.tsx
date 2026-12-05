import { useState, type FormEvent } from 'react';
import { content } from '../../content';
import type { LeadErrors } from '../../engine/leads';
import { submitLead } from '../../engine/react/leadPipeline';
import type { Booking, Slot } from '../../engine/scheduling';
import { makeBooking, requestMessage } from '../../engine/scheduling/ui';
import { Button } from '../Button';
import { Field } from '../Field';
import type { SentResult } from '../toolkit/LeadOutcome';
import type { MeetingType } from './useBooking';

interface DetailsFormProps {
  meeting: MeetingType;
  slot: Slot;
  visitorTz: string;
  businessTz: string;
  /** Package the visitor came from; passed on as the lead's interest. */
  pkgId?: string;
  onSent: (result: SentResult, booking: Booking) => void;
}

const bookingFor = (meeting: MeetingType, slot: Slot, id: string, visitorEmail?: string): Booking =>
  makeBooking({
    id,
    slot,
    meeting,
    siteName: content.site.name,
    organizerEmail: content.site.email,
    visitorEmail,
  });

export function DetailsForm({ meeting, slot, visitorTz, businessTz, pkgId, onSent }: DetailsFormProps) {
  const [values, setValues] = useState({ name: '', email: '', company: '', notes: '', website: '' });
  const [errors, setErrors] = useState<LeadErrors>({});
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const email = values.email.trim();
    const draft = bookingFor(meeting, slot, 'call-request', email || undefined);
    const res = await submitLead(
      {
        name: values.name,
        email,
        company: values.company.trim() || undefined,
        website: values.website,
        message: requestMessage(draft, visitorTz, businessTz, values.notes),
        interest: pkgId ? [pkgId] : [],
        fields: { meeting: meeting.id, slot: slot.start, timezone: visitorTz },
      },
      { source: 'website-booking' },
    );
    setBusy(false);
    if (res.ok) onSent(res, bookingFor(meeting, slot, res.lead.id, res.lead.email));
    else setErrors(res.errors);
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-describedby="details-note" className="grid gap-4 sm:grid-cols-2">
      <Field label="Name" name="name" autoComplete="name" required value={values.name} onChange={set('name')} error={errors.name} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        value={values.email}
        onChange={set('email')}
        error={errors.email}
        hint="Where the confirmation goes."
      />
      <Field
        label="Company"
        name="company"
        autoComplete="organization"
        value={values.company}
        onChange={set('company')}
        hint="Optional."
        className="sm:col-span-2"
      />
      <Field
        label="Anything to know beforehand?"
        name="notes"
        multiline
        rows={4}
        maxLength={1500}
        value={values.notes}
        onChange={set('notes')}
        hint="Optional. A line on what you want to cover is plenty."
        className="sm:col-span-2"
      />
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Leave this field empty
          <input tabIndex={-1} autoComplete="off" name="website" value={values.website} onChange={set('website')} />
        </label>
      </div>
      <div className="space-y-3 sm:col-span-2">
        <p id="details-note" className="text-sm text-ink-muted">
          Request this time; you will get a confirmation by email. Submitting does not reserve it. {content.engine.leads.responseTime}
        </p>
        {errors.message && (
          <p role="alert" className="text-sm text-error-ink">
            {errors.message}
          </p>
        )}
        <Button type="submit" size="lg" loading={busy} icon="calendar-check" className="w-full sm:w-auto">
          Request this time
        </Button>
      </div>
    </form>
  );
}
