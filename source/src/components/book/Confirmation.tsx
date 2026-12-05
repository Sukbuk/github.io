import { content } from '../../content';
import type { Booking } from '../../engine/scheduling';
import { formatDay, googleCalendarUrl, outlookUrl } from '../../engine/scheduling';
import { fallbackMailto, zoneOption, type SlotView } from '../../engine/scheduling/ui';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Panel } from '../Panel';
import { LeadOutcome, type SentResult } from '../toolkit/LeadOutcome';
import { downloadIcs } from './download';
import type { MeetingType } from './useBooking';

interface ConfirmationProps {
  result: SentResult;
  booking: Booking;
  meeting: MeetingType;
  view: SlotView;
  visitorTz: string;
  now: Date;
  onRestart: () => void;
}

/** After submitting: what happened to the request, the time in both zones, and calendar options. Never claims the slot is held. */
export function Confirmation({ result, booking, meeting, view, visitorTz, now, onRestart }: ConfirmationProps) {
  const zone = zoneOption(visitorTz, now);
  const day = formatDay(new Date(view.slot.start), visitorTz);

  return (
    <div className="space-y-6">
      <LeadOutcome result={result} what="call request" />

      <Panel as="section" aria-labelledby="requested-heading">
        <h2 id="requested-heading" className="spec-label">
          The time you asked for
        </h2>
        <p className="mt-3 text-xl font-semibold">
          {meeting.label}, <span className="font-mono">{meeting.minutes} min</span>
        </p>
        <p className="mt-1 text-lg">
          {day}, <span className="font-mono">{view.visitorTime}</span> {view.visitorZone}
          <span className="text-ink-muted"> in {zone.city}</span>
        </p>
        {!view.sameClock && (
          <p className="mt-1 font-mono text-sm text-ink-muted">
            {view.businessDayDiffers ? `${view.businessDay}, ` : ''}
            {view.businessTime} {view.businessZone} business time
          </p>
        )}
        <p className="mt-4 flex items-start gap-2 border-t border-rule pt-4 text-sm text-ink-muted">
          <Icon name="info" size={16} className="mt-0.5 shrink-0" />
          <span>
            This is a request. The time is not held until you receive a confirmation by email. {content.engine.leads.responseTime}
          </span>
        </p>
      </Panel>

      <Panel as="section" tone="alt" aria-labelledby="calendar-heading">
        <h2 id="calendar-heading" className="text-lg">
          Add a provisional entry to your calendar
        </h2>
        <p className="mt-1 text-sm text-ink-muted">Marked as requested. Remove it if the time does not work out.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="secondary" icon="download" onClick={() => downloadIcs(booking)}>
            Download .ics file
          </Button>
          <Button
            variant="secondary"
            icon="external-link"
            href={googleCalendarUrl(booking)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Google Calendar
          </Button>
          <Button
            variant="secondary"
            icon="external-link"
            href={outlookUrl(booking)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Outlook
          </Button>
        </div>
      </Panel>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Button variant="ghost" icon="undo" onClick={onRestart}>
          Request a different time
        </Button>
        <a
          href={fallbackMailto(content.site.email, `${meeting.label} request`)}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent-ink underline underline-offset-2"
        >
          <Icon name="mail" size={16} />
          Email {content.site.email} instead
        </a>
      </div>
    </div>
  );
}
