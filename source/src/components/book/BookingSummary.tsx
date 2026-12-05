import { formatDay } from '../../engine/scheduling';
import type { SlotView } from '../../engine/scheduling/ui';
import { zoneOption } from '../../engine/scheduling/ui';
import { Icon } from '../Icon';
import { Panel } from '../Panel';
import type { MeetingType } from './useBooking';

interface SummaryProps {
  meeting: MeetingType | undefined;
  view: SlotView | undefined;
  visitorTz: string;
  now: Date;
  /** Name of the package the visitor came from, if any. */
  topic?: string;
}

const dayFor = (view: SlotView, visitorTz: string) => formatDay(new Date(view.slot.start), visitorTz);

/** What has been chosen so far, in both time zones. Always says the time is a request, not a booking. */
export function BookingSummary({ meeting, view, visitorTz, now, topic }: SummaryProps) {
  const zone = zoneOption(visitorTz, now);
  return (
    <Panel as="section" aria-labelledby="summary-heading" aria-live="polite">
      <h2 id="summary-heading" className="spec-label">
        Your request
      </h2>
      <dl className="mt-4 space-y-4">
        <div>
          <dt className="text-sm text-ink-muted">Call</dt>
          <dd className="mt-0.5 font-semibold">
            {meeting ? (
              <>
                {meeting.label} <span className="font-mono text-sm font-normal text-ink-muted">{meeting.minutes} min</span>
              </>
            ) : (
              <span className="font-normal text-ink-muted">Not chosen yet</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-muted">Time</dt>
          <dd className="mt-0.5">
            {view ? (
              <>
                <span className="block font-semibold">
                  {dayFor(view, visitorTz)}, <span className="font-mono">{view.visitorTime}</span> {view.visitorZone}
                </span>
                <span className="block text-sm text-ink-muted">in your time zone, {zone.city}</span>
                {!view.sameClock && (
                  <span className="mt-1 block font-mono text-sm text-ink-muted">
                    {view.businessDayDiffers ? `${view.businessDay}, ` : ''}
                    {view.businessTime} {view.businessZone} business time
                  </span>
                )}
              </>
            ) : (
              <span className="text-ink-muted">Not chosen yet</span>
            )}
          </dd>
        </div>
        {topic && (
          <div>
            <dt className="text-sm text-ink-muted">About</dt>
            <dd className="mt-0.5 font-semibold">{topic}</dd>
          </div>
        )}
      </dl>
      <p className="mt-5 flex items-start gap-2 border-t border-rule pt-4 text-sm text-ink-muted">
        <Icon name="info" size={16} className="mt-0.5 shrink-0" />
        <span>A request, not a reservation. The time is only held once you get a confirmation by email.</span>
      </p>
    </Panel>
  );
}

/** One-line version pinned under the header on small screens once a call is chosen. */
export function MobileSummary({ meeting, view, visitorTz }: Omit<SummaryProps, 'now' | 'topic'>) {
  if (!meeting) return null;
  return (
    <div
      className="sticky top-14 z-30 -mx-4 border-b border-rule bg-canvas/95 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden"
      aria-hidden
    >
      <p className="truncate text-sm">
        <span className="font-semibold">{meeting.label}</span>
        <span className="text-ink-muted">
          {' / '}
          {view ? `${dayFor(view, visitorTz)}, ${view.visitorTime} ${view.visitorZone}` : 'pick a time'}
        </span>
      </p>
    </div>
  );
}
