import { content } from '../../content';
import { formatDate } from '../../engine/pricing';
import { CapacityBadge } from '../CapacityBadge';
import { Icon } from '../Icon';
import { Panel } from '../Panel';

const STEPS = [
  { title: 'You request a time', body: 'Pick a call and a time that suits you. Choosing a time does not reserve it.' },
  { title: 'You check and send', body: 'You see exactly what is shared. If your email app opens with a prepared message, press send; nothing leaves until you do.' },
] as const;

/** The honest sequence after submitting, plus availability and the email alternative. */
export function WhatHappensNext() {
  const { responseTime } = content.engine.leads;
  const { nextStart } = content.engine.capacity;
  const phases = content.process.phases.map((p) => p.label);

  return (
    <div className="space-y-6">
      <Panel as="section" aria-labelledby="next-heading">
        <h2 id="next-heading" className="spec-label">
          What happens next
        </h2>
        <ol className="mt-4 space-y-4">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span aria-hidden className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-xs border border-rule-strong font-mono text-xs">
                {i + 1}
              </span>
              <div>
                <p className="font-semibold">{step.title}</p>
                <p className="text-sm text-ink-muted">{step.body}</p>
              </div>
            </li>
          ))}
          <li className="flex gap-3">
            <span aria-hidden className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-xs border border-rule-strong font-mono text-xs">
              3
            </span>
            <div>
              <p className="font-semibold">You get a confirmation</p>
              <p className="text-sm text-ink-muted">{responseTime}</p>
            </div>
          </li>
          <li className="flex gap-3">
            <span aria-hidden className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-xs border border-rule-strong font-mono text-xs">
              4
            </span>
            <div>
              <p className="font-semibold">We talk it through</p>
              <p className="text-sm text-ink-muted">
                If you carry on, a project moves through {phases.join(', ').toLowerCase()}.
              </p>
            </div>
          </li>
        </ol>
      </Panel>

      <Panel as="section" tone="alt" aria-label="Availability and contact" className="space-y-4">
        <CapacityBadge />
        <p className="text-sm text-ink-muted">
          Discovery calls can be booked before the project start date of{' '}
          <span className="font-mono text-ink">{formatDate(nextStart)}</span>.
        </p>
        <p className="flex items-start gap-2 border-t border-rule pt-4 text-sm">
          <Icon name="mail" size={16} className="mt-0.5 shrink-0 text-accent-ink" />
          <span>
            <span className="font-semibold">Prefer email?</span>{' '}
            <a
              href={`mailto:${content.site.email}?subject=${encodeURIComponent('Call request')}`}
              className="inline-flex min-h-11 items-center font-medium text-accent-ink underline underline-offset-2 sm:min-h-0"
            >
              {content.site.email}
            </a>
          </span>
        </p>
      </Panel>
    </div>
  );
}
