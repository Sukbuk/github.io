import { useEffect, useRef, useState, type FormEvent } from 'react';
import { content } from '../../content';
import type { Assessment } from '../../content/schema';
import type { LeadErrors } from '../../engine/leads';
import { features } from '../../engine/react/instances';
import { submitLead } from '../../engine/react/leadPipeline';
import type { ReadinessResult } from '../../engine/recommend';
import { readinessSummaryText, reviewMeetingType } from '../../engine/learn/ui';
import { cx } from '../../lib/cx';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { Field } from '../Field';
import { Icon } from '../Icon';
import { PackageCard } from '../PackageCard';
import { Panel } from '../Panel';
import { CopyButton } from '../ui/CopyButton';
import { Meter } from '../ui/Stat';
import { GaugeChart } from './GaugeChart';
import { LeadOutcome, type SentResult } from './LeadOutcome';
import { SpiderChart } from './SpiderChart';

interface ReadinessResultsProps {
  assessment: Assessment;
  result: ReadinessResult;
  /** The compact answer string that reproduces this result in a URL. */
  encoded: string;
  onEdit: () => void;
  onRetake: () => void;
}

export function ReadinessResults({ assessment, result, encoded, onEdit, onRetake }: ReadinessResultsProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const { level, dimensions, nextStep, weakest } = result;
  const weakestDimension = dimensions.find((d) => d.id === weakest);
  const pkg = nextStep ? content.packageById(nextStep.packageId) : undefined;
  const review = reviewMeetingType(content.engine.scheduling.meetingTypes);
  const sorted = [...assessment.levels].sort((a, b) => a.min - b.min);
  const summary = dimensions.map((d) => `${d.label} ${d.score}`).join(', ');

  const bookingSearch = new URLSearchParams();
  if (review) bookingSearch.set('type', review.id);
  if (pkg) bookingSearch.set('pkg', pkg.id);
  const bookingTo = `/book${bookingSearch.size ? `?${bookingSearch}` : ''}`;

  return (
    <div className="space-y-8">
      <Panel className="grid items-center gap-8 md:grid-cols-[auto_1fr] md:gap-10 md:p-8">
        <div className="mx-auto md:mx-0">
          <GaugeChart
            value={result.overall}
            ticks={sorted.slice(1).map((l) => l.min)}
            label={`Overall readiness ${result.overall} out of 100, level ${level.label}`}
          />
        </div>
        <div className="min-w-0">
          <p className="spec-label">Your result</p>
          <h2 ref={headingRef} tabIndex={-1} className="mt-2 text-3xl outline-none">
            {level.label}
          </h2>
          <p className="mt-3 max-w-prose text-ink-muted">{level.summary}</p>

          <ol className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-rule-strong bg-rule-strong sm:grid-cols-4">
            {sorted.map((l) => (
              <li
                key={l.id}
                aria-current={l.id === level.id ? 'step' : undefined}
                className={cx('bg-panel px-3 py-2', l.id === level.id && 'bg-accent text-on-accent')}
              >
                <p className="text-sm font-semibold">{l.label}</p>
                <p className={cx('font-mono text-xs', l.id === level.id ? 'opacity-80' : 'text-ink-muted')}>
                  from {l.min}
                </p>
              </li>
            ))}
          </ol>

          <div className="mt-5 flex flex-wrap gap-2">
            <CopyButton text={() => window.location.href} size="md" label="Copy link to this result" done="Link to your result copied" />
            <Button variant="ghost" icon="pencil" onClick={onEdit}>
              Edit answers
            </Button>
            <Button variant="ghost" icon="undo" onClick={onRetake}>
              Start again
            </Button>
          </div>
        </div>
      </Panel>

      <section aria-labelledby="dimension-heading" className="grid items-center gap-8 lg:grid-cols-2">
        <div>
          <h2 id="dimension-heading" className="text-2xl">
            Where you are strongest and weakest
          </h2>
          <p className="mt-2 max-w-prose text-ink-muted">
            Each score is the share of the maximum for the questions in that area, from 0 to 100.
          </p>
          <ul className="mt-6 space-y-5">
            {dimensions.map((d) => {
              const detail = assessment.dimensions.find((x) => x.id === d.id);
              return (
                <li key={d.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <p className="flex items-center gap-2 font-semibold">
                      {d.label}
                      {d.id === weakest && <Chip variant="accent">Weakest</Chip>}
                    </p>
                    <p className="font-mono text-lg tabular-nums text-accent-ink">{d.score}</p>
                  </div>
                  <Meter value={d.score} max={100} label={`${d.label} score`} className="mt-2" />
                  {detail && <p className="mt-1.5 text-sm text-ink-muted">{detail.summary}</p>}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex justify-center">
          <SpiderChart dimensions={dimensions} label={`Scores by dimension out of 100: ${summary}`} />
        </div>
      </section>

      {nextStep && (
        <section aria-labelledby="next-step-heading" className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
          <Panel tone="alt" className="md:p-8">
            <p className="spec-label">Recommended next step</p>
            <h2 id="next-step-heading" className="mt-2 text-2xl">
              {nextStep.headline}
            </h2>
            <p className="mt-3 max-w-prose text-ink-muted">{nextStep.body}</p>
            {weakestDimension && (
              <p className="mt-4 text-sm text-ink-muted">
                Chosen because {weakestDimension.label.toLowerCase()} scored lowest, at{' '}
                <span className="font-mono text-ink">{weakestDimension.score}</span> out of 100.
              </p>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              {features.quote && pkg ? (
                <Button to={`/quote?pkg=${pkg.id}`} iconRight="arrow-right">
                  Price this next step
                </Button>
              ) : (
                <Button to="/contact" iconRight="arrow-right">
                  Talk it through
                </Button>
              )}
              {features.booking && (
                <Button to={bookingTo} variant="secondary" icon="calendar">
                  Book a review of my results
                </Button>
              )}
            </div>
          </Panel>
          {pkg && <PackageCard pkg={pkg} featured maxDeliverables={3} />}
        </section>
      )}

      <ReportRequest result={result} encoded={encoded} packageId={nextStep?.packageId} />

      <p className="flex items-start gap-2 text-sm text-ink-muted">
        <Icon name="info" className="mt-0.5 shrink-0" />
        <span>
          This is a self-assessment. It reflects the answers you chose, not an audit of your team, and it is a starting
          point for a conversation rather than a verdict. Nothing here was sent anywhere.
        </span>
      </p>
    </div>
  );
}

interface ReportRequestProps {
  result: ReadinessResult;
  encoded: string;
  packageId?: string;
}

/** The optional "email me this report" form. Results are already on screen; this only runs when the visitor asks. */
function ReportRequest({ result, encoded, packageId }: ReportRequestProps) {
  const [values, setValues] = useState({ name: '', email: '', company: '', website: '' });
  const [errors, setErrors] = useState<LeadErrors>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<SentResult | null>(null);

  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await submitLead(
      {
        name: values.name,
        email: values.email,
        company: values.company.trim() || undefined,
        website: values.website,
        message: readinessSummaryText(result, { encoded, url: window.location.href }),
        interest: packageId ? [packageId] : [],
        fields: { readiness: encoded },
      },
      { source: 'website-contact' },
    );
    setBusy(false);
    if (res.ok) {
      setErrors({});
      setSent(res);
    } else {
      setErrors(res.errors);
    }
  }

  return (
    <Panel aria-labelledby="report-heading" as="section" className="md:p-8">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="spec-label">Optional</p>
          <h2 id="report-heading" className="mt-2 text-2xl">
            Email me this report
          </h2>
          <p className="mt-3 max-w-prose text-ink-muted">
            Your result is already above and nothing has been sent. If you would like a copy kept and a person to look at
            it, add your details. We prepare an email with your scores; you press send, so a copy also lands in your own
            Sent folder.
          </p>
        </div>

        {sent ? (
          <LeadOutcome result={sent} what="report" />
        ) : (
          <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Name"
              name="name"
              autoComplete="name"
              required
              value={values.name}
              onChange={set('name')}
              error={errors.name}
            />
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={values.email}
              onChange={set('email')}
              error={errors.email}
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
            <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>
                Leave this field empty
                <input tabIndex={-1} autoComplete="off" name="website" value={values.website} onChange={set('website')} />
              </label>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" loading={busy} icon="send">
                Prepare my report email
              </Button>
              {errors.message && (
                <p role="alert" className="mt-2 text-sm text-error-ink">
                  {errors.message}
                </p>
              )}
            </div>
          </form>
        )}
      </div>
    </Panel>
  );
}
