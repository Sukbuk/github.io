import { useEffect, useRef, type ReactNode } from 'react';
import { content } from '../../content';
import type { SubmitResult } from '../../engine/react/leadPipeline';
import { cx } from '../../lib/cx';
import { Button } from '../Button';
import { Icon } from '../Icon';

export type SentResult = Extract<SubmitResult, { ok: true }>;

interface LeadOutcomeProps {
  result: SentResult;
  /** What the visitor submitted, for the wording: "request" or "report". */
  what: string;
  className?: string;
  children?: ReactNode;
}

/**
 * Says exactly what happened to a submitted lead. A prepared hand-off (a mail draft) is the primary
 * action, because until the visitor opens it and presses send nothing has left their device.
 */
export function LeadOutcome({ result, what, className, children }: LeadOutcomeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { outcome } = result;
  const handoff = result.handoff?.url ? { url: result.handoff.url } : undefined;
  const email = content.site.email;
  const { responseTime } = content.engine.leads;

  // Move focus to the outcome so keyboard and screen reader users land on the next step.
  useEffect(() => {
    ref.current?.focus();
  }, []);

  const failed = outcome === 'failed' && !handoff;
  const pending = Boolean(handoff);

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="status"
      aria-live="polite"
      className={cx(
        'rounded-lg border p-5 outline-none sm:p-6',
        failed ? 'border-error-ink' : pending ? 'border-accent bg-panel' : 'border-rule-strong bg-panel',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <Icon
          name={failed ? 'warning' : pending ? 'mail-check' : 'circle-check'}
          size={24}
          className={cx('mt-0.5 shrink-0', failed ? 'text-error-ink' : pending ? 'text-accent-ink' : 'text-success-ink')}
        />
        <div className="min-w-0">
          {handoff ? (
            <>
              <h3 className="text-lg">One more step: send the email</h3>
              <p className="mt-2 text-ink-muted">
                Your {what} is ready, but nothing has been sent yet. Open the email below, check it and press send.{' '}
                {responseTime}
              </p>
              <Button href={handoff.url} size="lg" icon="mail-check" className="mt-4 w-full sm:w-auto">
                {`Open the email to send your ${what}`}
              </Button>
              <p className="mt-3 text-sm text-ink-muted">
                Nothing opened? Write to{' '}
                <a href={`mailto:${email}`} className="font-medium text-accent-ink underline underline-offset-2">
                  {email}
                </a>{' '}
                instead.
              </p>
            </>
          ) : failed ? (
            <>
              <h3 className="text-lg">That did not go through</h3>
              <p className="mt-2 text-ink-muted">
                Nothing was sent. Please email{' '}
                <a href={`mailto:${email}`} className="font-medium text-accent-ink underline underline-offset-2">
                  {email}
                </a>{' '}
                directly.
              </p>
            </>
          ) : outcome === 'sent' ? (
            <>
              <h3 className="text-lg">Sent</h3>
              <p className="mt-2 text-ink-muted">Your {what} was delivered. {responseTime}</p>
            </>
          ) : (
            <>
              <h3 className="text-lg">Saved in this browser only</h3>
              <p className="mt-2 text-ink-muted">
                Nothing has been sent to anyone. To get your {what} to us, email{' '}
                <a href={`mailto:${email}`} className="font-medium text-accent-ink underline underline-offset-2">
                  {email}
                </a>
                .
              </p>
            </>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
