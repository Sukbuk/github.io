import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { m, useReducedMotion } from 'framer-motion';
import { content } from '../content';
import type { Booking } from '../engine/scheduling';
import type { SlotView } from '../engine/scheduling/ui';
import { features } from '../engine/react/instances';
import { Button } from '../components/Button';
import { CapacityBadge } from '../components/CapacityBadge';
import { Panel } from '../components/Panel';
import { BookingSummary, MobileSummary } from '../components/book/BookingSummary';
import { Confirmation } from '../components/book/Confirmation';
import { DayStrip } from '../components/book/DayStrip';
import { DetailsForm } from '../components/book/DetailsForm';
import { MeetingTypePicker } from '../components/book/MeetingTypePicker';
import { Stepper, type StepperStep } from '../components/book/Stepper';
import { TimeGrid } from '../components/book/TimeGrid';
import { TimeZonePicker } from '../components/book/TimeZonePicker';
import { useBookingFlow, type MeetingType } from '../components/book/useBooking';
import { WhatHappensNext } from '../components/book/WhatHappensNext';
import type { SentResult } from '../components/toolkit/LeadOutcome';
import { PageHero } from '../components/ui/PageHero';

interface Sent {
  result: SentResult;
  booking: Booking;
  meeting: MeetingType;
  view: SlotView;
}

const IDS = { call: 'book-call', time: 'book-time', details: 'book-details' } as const;

function StepSection({ id, n, title, hint, children }: { id: string; n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-32 lg:scroll-mt-24">
      <div className="mb-1 flex items-baseline gap-3">
        <span aria-hidden className="font-mono text-sm text-ink-muted">
          {String(n).padStart(2, '0')}
        </span>
        <h2 id={`${id}-heading`} className="text-xl">
          {title}
        </h2>
      </div>
      {hint && <p className="mb-5 text-ink-muted">{hint}</p>}
      {!hint && <div className="mb-5" />}
      {children}
    </section>
  );
}

function NativeScheduler() {
  const flow = useBookingFlow();
  const reduced = useReducedMotion();
  const [sent, setSent] = useState<Sent | undefined>();
  const pending = useRef<string | null>(null);
  const { meeting, slot, view } = flow;

  // Scrolls once a new section has rendered. Only on the first choice, so arrow-keying through radio cards never jumps the page.
  useEffect(() => {
    const id = pending.current;
    if (!id) return;
    pending.current = null;
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, [meeting, slot, reduced]);

  const jump = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });

  const current = sent ? 3 : slot ? 2 : meeting ? 1 : 0;
  const steps: StepperStep[] = [
    { label: 'Call', target: IDS.call },
    { label: 'Time', target: IDS.time },
    { label: 'Details', target: IDS.details },
    { label: 'Requested' },
  ];
  const pkg = flow.pkgId ? content.packageById(flow.pkgId) : undefined;
  const { responseTime } = content.engine.leads;

  return (
    <>
      <PageHero
        compact
        eyebrow="Book a call"
        title="Request a call"
        lede={`Choose a call and a time that suits you. Choosing a time does not reserve it: you send a request and get a confirmation by email. ${responseTime}`}
      />

      <div className="container-base py-8 lg:py-12">
        <Stepper steps={steps} current={current} onJump={jump} />
        <p role="status" aria-live="polite" className="sr-only">
          {`Step ${current + 1} of ${steps.length}: ${steps[current].label}`}
        </p>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-12 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="min-w-0 space-y-12">
            {!sent && <MobileSummary meeting={meeting} view={view} visitorTz={flow.visitorTz} />}

            {sent ? (
              <Confirmation
                result={sent.result}
                booking={sent.booking}
                meeting={sent.meeting}
                view={sent.view}
                visitorTz={flow.visitorTz}
                now={flow.now}
                onRestart={() => {
                  setSent(undefined);
                  flow.restart();
                }}
              />
            ) : (
              <>
                <StepSection id={IDS.call} n={1} title="What would you like to talk about?">
                  <MeetingTypePicker
                    types={flow.cfg.meetingTypes}
                    value={meeting?.id}
                    onChange={(id) => {
                      if (!meeting) pending.current = IDS.time;
                      flow.chooseMeeting(id);
                    }}
                  />
                </StepSection>

                {meeting && (
                  <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
                    <StepSection
                      id={IDS.time}
                      n={2}
                      title="Pick a time"
                      hint="Times are shown in your time zone first, with the business time beside each one."
                    >
                      <div className="space-y-8">
                        <TimeZonePicker
                          options={flow.zones}
                          value={flow.visitorTz}
                          businessTz={flow.businessTz}
                          detected={flow.detected}
                          now={flow.now}
                          onChange={flow.chooseZone}
                        />
                        <DayStrip cells={flow.cells} value={flow.dayCell?.day} onChange={flow.chooseDay} />
                        <TimeGrid
                          views={flow.views}
                          day={flow.dayCell}
                          value={slot}
                          onChange={(next) => {
                            if (!slot) pending.current = IDS.details;
                            flow.chooseSlot(next);
                          }}
                        />
                      </div>
                    </StepSection>
                  </m.div>
                )}

                {meeting && slot && view && (
                  <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
                    <StepSection
                      id={IDS.details}
                      n={3}
                      title="Where should the confirmation go?"
                      hint="Only a name and an email are needed."
                    >
                      <DetailsForm
                        meeting={meeting}
                        slot={slot}
                        visitorTz={flow.visitorTz}
                        businessTz={flow.businessTz}
                        pkgId={flow.pkgId}
                        onSent={(result, booking) => setSent({ result, booking, meeting, view })}
                      />
                    </StepSection>
                  </m.div>
                )}
              </>
            )}
          </div>

          <aside
            aria-label="Summary and what happens next"
            className="scroll-thin -m-1 space-y-6 p-1 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto"
          >
            <div className="hidden lg:block">
              <BookingSummary
                meeting={sent?.meeting ?? meeting}
                view={sent?.view ?? view}
                visitorTz={flow.visitorTz}
                now={flow.now}
                topic={pkg?.label}
              />
            </div>
            <WhatHappensNext />
            {features.quote && (
              <p className="text-sm text-ink-muted">
                Want a price before you talk?{' '}
                <Link
                  to={pkg ? `/quote?pkg=${encodeURIComponent(pkg.id)}` : '/quote'}
                  className="inline-flex min-h-11 items-center font-medium text-accent-ink underline underline-offset-2 sm:min-h-0"
                >
                  Build an instant quote
                </Link>
                .
              </p>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}

function ExternalScheduler({ url }: { url: string }) {
  return (
    <>
      <PageHero
        compact
        eyebrow="Book a call"
        title="Choose a time"
        lede="Scheduling runs on an external page that opens in a new tab. It has its own privacy practices."
      />
      <div className="container-base grid gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:py-14">
        <Panel as="section" aria-labelledby="external-heading">
          <h2 id="external-heading" className="text-xl">
            Open the scheduling page
          </h2>
          <p className="mt-2 text-ink-muted">{content.engine.leads.responseTime}</p>
          <Button href={url} target="_blank" rel="noopener noreferrer" size="lg" iconRight="external-link" className="mt-5">
            Choose a time
          </Button>
        </Panel>
        <Panel as="section" tone="alt" aria-label="Availability and contact" className="space-y-4">
          <CapacityBadge />
          <p className="text-sm">
            <span className="font-semibold">Prefer email?</span>{' '}
            <a
              href={`mailto:${content.site.email}`}
              className="inline-flex min-h-11 items-center font-medium text-accent-ink underline underline-offset-2 sm:min-h-0"
            >
              {content.site.email}
            </a>
          </p>
        </Panel>
      </div>
    </>
  );
}

export default function Book() {
  const { provider, link } = content.engine.scheduling;
  return provider === 'link' && link ? <ExternalScheduler url={link} /> : <NativeScheduler />;
}
