import { useEffect, useRef } from 'react';
import type { Assessment } from '../../content/schema';
import type { ReadinessAnswers } from '../../engine/recommend';
import { cx } from '../../lib/cx';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Meter } from '../ui/Stat';

interface ReadinessFlowProps {
  assessment: Assessment;
  answers: ReadinessAnswers;
  /** Index of the question on screen. */
  step: number;
  /** Record an answer. */
  onAnswer: (questionId: string, option: number) => void;
  /** Go to a question, or past the last one to see results. */
  onStep: (step: number) => void;
  /** True when every question has an answer. */
  complete: boolean;
}

const ADVANCE_DELAY_MS = 260;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** One question at a time, as large radio cards. Digits answer and move on; arrow keys only change the selection. */
export function ReadinessFlow({ assessment, answers, step, onAnswer, onStep, complete }: ReadinessFlowProps) {
  const { questions, dimensions } = assessment;
  const total = questions.length;
  const question = questions[step];
  const dimension = dimensions.find((d) => d.id === question.dimension);
  const answered = questions.filter((q) => Object.hasOwn(answers, q.id)).length;
  const current = Object.hasOwn(answers, question.id) ? answers[question.id] : undefined;
  const isLast = step === total - 1;

  const legendRef = useRef<HTMLLegendElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const mounted = useRef(false);

  // The next destination from here: the following question, or results (or the first gap) after the last.
  const nextStep = (from: number, nextAnswers: ReadinessAnswers) => {
    if (from < total - 1) return from + 1;
    const gap = questions.findIndex((q) => !Object.hasOwn(nextAnswers, q.id));
    return gap === -1 ? total : gap;
  };

  const chooseAndAdvance = (option: number) => {
    window.clearTimeout(timer.current);
    onAnswer(question.id, option);
    const target = nextStep(step, { ...answers, [question.id]: option });
    timer.current = window.setTimeout(() => onStep(target), ADVANCE_DELAY_MS);
  };

  // Keep focus with the question when it changes, so screen readers announce it; skip the first paint.
  useEffect(() => {
    if (mounted.current) legendRef.current?.focus();
    mounted.current = true;
  }, [step]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const optionCount = question.options.length;
  const choosing = useRef(chooseAndAdvance);
  useEffect(() => {
    choosing.current = chooseAndAdvance;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= optionCount) {
        e.preventDefault();
        choosing.current(n - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [optionCount, step]);

  const advanceFromButton = () => {
    window.clearTimeout(timer.current);
    onStep(nextStep(step, answers));
  };

  return (
    <form
      aria-labelledby="readiness-question"
      onSubmit={(e) => {
        e.preventDefault();
        if (current !== undefined) advanceFromButton();
      }}
      className="mx-auto max-w-3xl"
    >
      <div className="mb-6">
        <div className="mb-2 flex items-baseline justify-between gap-4">
          <p className="spec-label">
            Question <span className="spec-value">{step + 1}</span> of <span className="spec-value">{total}</span>
          </p>
          <p className="spec-label">
            <span className="spec-value">{answered}</span> answered
          </p>
        </div>
        <Meter value={answered} max={total} label="Questions answered" />
        <ol aria-hidden className="mt-2 grid gap-1" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
          {questions.map((q, i) => (
            <li
              key={q.id}
              className={cx(
                'h-1 rounded-xs',
                i === step ? 'bg-ink' : Object.hasOwn(answers, q.id) ? 'bg-accent' : 'bg-rule-strong',
              )}
            />
          ))}
        </ol>
      </div>

      <fieldset className="min-w-0">
        <legend
          ref={legendRef}
          id="readiness-question"
          tabIndex={-1}
          className="mb-1 w-full rounded-sm text-2xl font-semibold leading-snug text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
        >
          {question.prompt}
        </legend>
        {dimension && <p className="spec-label mb-5">{dimension.label}</p>}

        <div className="grid gap-3">
          {question.options.map((text, i) => (
            <label
              key={`${question.id}-${i}`}
              onClick={(e) => {
                // The browser re-dispatches a click on the radio itself; only the label's own click advances.
                if (e.target instanceof HTMLInputElement) return;
                chooseAndAdvance(i);
              }}
              className={cx(
                'group relative flex min-h-14 cursor-pointer items-start gap-4 rounded-lg border bg-panel p-4 transition-[border-color,background-color,box-shadow] duration-300 ease-standard',
                'border-rule-strong hover:border-accent-ink hover:shadow-halo-hover',
                'has-[:checked]:border-accent has-[:checked]:bg-panel-alt has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
              )}
            >
              <input
                type="radio"
                name={question.id}
                value={i}
                checked={current === i}
                onChange={() => onAnswer(question.id, i)}
                className="sr-only"
              />
              <span
                aria-hidden
                className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-sm border border-rule-strong font-mono text-sm text-ink-muted transition-colors group-has-[:checked]:border-accent group-has-[:checked]:bg-accent group-has-[:checked]:text-on-accent"
              >
                {current === i ? <Icon name="check" /> : i + 1}
              </span>
              <span className="text-base leading-snug text-ink">{text}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <p className="mt-4 hidden text-sm text-ink-muted sm:block">
        Press <kbd className="kbd">1</kbd> to <kbd className="kbd">{optionCount}</kbd> to answer and move on, or use the
        arrow keys and Enter.
      </p>

      <div className="mt-6 flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          icon="arrow-left"
          disabled={step === 0}
          onClick={() => {
            window.clearTimeout(timer.current);
            onStep(step - 1);
          }}
        >
          Back
        </Button>
        <Button type="submit" iconRight={isLast && complete ? 'check' : 'arrow-right'} disabled={current === undefined}>
          {isLast ? (complete ? 'See my results' : 'Next') : 'Next'}
        </Button>
      </div>
    </form>
  );
}
