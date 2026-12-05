import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { content } from '../content';
import { defaultSelection, encodeQuote, formatWeeks, packagePriceLabel, priceItem } from '../engine/pricing';
import { recommend, type FinderAnswers } from '../engine/recommend';
import { features, track } from '../engine/react/instances';
import { cx } from '../lib/cx';
import { Button } from './Button';
import { Chip } from './Chip';
import { Icon, isIconName } from './Icon';
import { Panel } from './Panel';

const { finder } = content;
const PACKAGE_IDS = content.packages.map((p) => p.id);
const TOTAL = finder.questions.length;

/** A quote link with the package preselected and the clarity the visitor's answers implied. */
function quoteHref(packageId: string, defaults: { clarity?: string; urgency?: string }) {
  const selection = defaultSelection(content.pricing, packageId, defaults);
  return `/quote?q=${encodeQuote({ items: [selection] })}`;
}

/**
 * Guided "what do I need?" flow driven by content.finder. Every answer re-ranks the packages through
 * the recommend engine, so the leading fit is visible while the visitor is still answering, and the
 * result links into the quote builder already configured.
 */
export function SolutionFinder({ id = 'find', className }: { id?: string; className?: string }) {
  const [answers, setAnswers] = useState<FinderAnswers>({});
  const [step, setStep] = useState(0);
  const focusRef = useRef<HTMLElement | null>(null);
  const setFocusTarget = (el: HTMLElement | null) => {
    focusRef.current = el;
  };
  const moved = useRef(false);

  const rec = useMemo(() => recommend(finder, answers, PACKAGE_IDS), [answers]);
  const done = step >= TOTAL;
  const question = finder.questions[step];

  // Keyboard and screen-reader users land on the new question rather than being left on a removed control.
  useEffect(() => {
    if (!moved.current) return;
    focusRef.current?.focus();
  }, [step]);

  const choose = (questionId: string, optionId: string) => {
    if (rec.answered === 0) track('finder-used');
    moved.current = true;
    setAnswers((a) => ({ ...a, [questionId]: optionId }));
    setStep((s) => Math.min(s + 1, TOTAL));
  };
  const go = (to: number) => {
    moved.current = true;
    setStep(Math.max(0, Math.min(to, TOTAL)));
  };
  const reset = () => {
    moved.current = true;
    setAnswers({});
    setStep(0);
  };

  const primary = rec.primary && content.packageById(rec.primary.packageId);
  const price = primary ? packagePriceLabel(content.pricing, primary.id) : undefined;
  const item = primary ? priceItem(content.pricing, defaultSelection(content.pricing, primary.id, rec.defaults)) : undefined;

  return (
    <Panel id={id} spotlight className={cx('scroll-mt-24 p-0', className)} aria-label="Solution finder">
      <div className="flex items-center justify-between gap-4 border-b border-rule px-5 py-3">
        <span className="spec-label">Solution finder</span>
        <ol className="flex items-center gap-1.5" aria-label="Progress">
          {finder.questions.map((q, i) => {
            const answered = Boolean(answers[q.id]);
            return (
              <li key={q.id}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  disabled={!answered && i > step}
                  aria-current={i === step && !done ? 'step' : undefined}
                  aria-label={`Question ${i + 1} of ${TOTAL}${answered ? ', answered' : ''}`}
                  className="group flex size-6 items-center justify-center disabled:cursor-default"
                >
                  <span
                    className={cx(
                      'block h-1.5 w-6 rounded-sm transition-colors duration-300 ease-standard',
                      i === step && !done ? 'bg-accent' : answered ? 'bg-accent/60' : 'bg-rule-strong',
                    )}
                  />
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="px-5 py-6 md:px-8 md:py-8">
        <AnimatePresence mode="wait" initial={false}>
          {!done && question && (
            <m.div key={question.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <fieldset>
                <legend ref={setFocusTarget} tabIndex={-1} className="text-xl font-semibold text-ink outline-none md:text-2xl">
                  {question.prompt}
                </legend>
                {question.hint && <p className="mt-1.5 text-sm text-ink-muted">{question.hint}</p>}
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {question.options.map((o) => (
                    <label
                      key={o.id}
                      className="group relative flex min-h-14 cursor-pointer items-start gap-3 rounded-sm border border-rule-strong bg-panel p-4 transition-colors duration-300 ease-standard hover:border-accent hover:bg-panel-alt has-[:checked]:border-accent has-[:checked]:bg-panel-alt has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus"
                    >
                      <input
                        type="radio"
                        name={question.id}
                        value={o.id}
                        checked={answers[question.id] === o.id}
                        onChange={() => choose(question.id, o.id)}
                        className="sr-only"
                      />
                      {isIconName(o.icon) && <Icon name={o.icon} className="mt-0.5 shrink-0 text-accent-ink" />}
                      <span>
                        <span className="block font-semibold text-ink">{o.label}</span>
                        {o.hint && <span className="mt-0.5 block text-sm text-ink-muted">{o.hint}</span>}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-2">
                  {step > 0 && <Button variant="ghost" size="sm" icon="arrow-left" onClick={() => go(step - 1)}>Back</Button>}
                  {answers[question.id] && (
                    <Button variant="secondary" size="sm" iconRight="arrow-right" onClick={() => go(step + 1)}>Next</Button>
                  )}
                </div>
                <p role="status" aria-live="polite" className="text-sm text-ink-muted">
                  {rec.answered > 0 && primary ? (
                    <>Leading fit so far: <span className="font-semibold text-ink">{primary.label}</span></>
                  ) : (
                    `Question ${step + 1} of ${TOTAL}`
                  )}
                </p>
              </div>
            </m.div>
          )}

          {done && primary && price && item && (
            <m.div key="result" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
              <h3 ref={setFocusTarget} tabIndex={-1} className="spec-label outline-none">Best fit for you</h3>
              <div className="mt-3 grid gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                <div>
                  <h4 className="text-2xl">{primary.label}</h4>
                  <p className="mt-2 text-ink-muted">{primary.summary}</p>
                  {rec.primary && rec.primary.reasons.length > 0 && (
                    <p className="mt-4 text-sm text-ink-muted">
                      <span className="spec-label mr-2">Because you said</span>
                      {[...new Set(rec.primary.reasons)].join(', ')}.
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap gap-3">
                    {features.quote && <Button to={quoteHref(primary.id, rec.defaults)} iconRight="arrow-right">See the itemised price</Button>}
                    {features.booking && <Button to={`/book?pkg=${primary.id}`} variant="secondary" icon="calendar">Book a call</Button>}
                    {!features.quote && !features.booking && <Button to="/contact" iconRight="arrow-right">Talk to us</Button>}
                  </div>
                </div>
                <div className="rounded-sm border border-rule bg-panel-alt p-5">
                  <p className="flex items-baseline gap-1.5">
                    {price.lead && <span className="text-sm text-ink-muted">{price.lead}</span>}
                    <span className="font-mono text-3xl font-medium text-accent-ink">{price.amount}</span>
                    {price.unit && <span className="text-sm text-ink-muted">{price.unit}</span>}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">{price.note}</p>
                  {item.weeks && (
                    <p className="mt-4 flex items-center gap-2 text-sm"><Icon name="timer" className="text-accent-ink" />{formatWeeks(item.weeks)}</p>
                  )}
                  {rec.alternatives.length > 0 && (
                    <div className="mt-4 border-t border-rule pt-4">
                      <p className="spec-label mb-2">Also consider</p>
                      <ul className="flex flex-wrap gap-2">
                        {rec.alternatives.map((a) => {
                          const alt = content.packageById(a.packageId);
                          return alt ? (
                            <li key={a.packageId}>
                              <Chip variant="muted">{alt.label}</Chip>
                            </li>
                          ) : null;
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-6">
                <Button variant="ghost" size="sm" icon="undo" onClick={reset}>Start over</Button>
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </Panel>
  );
}
