import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { content } from '../content';
import { decodeAnswers, encodeAnswers, estimateMinutes, firstUnanswered } from '../engine/learn/ui';
import { track } from '../engine/react/instances';
import { scoreReadiness } from '../engine/recommend';
import { ReadinessFlow } from '../components/toolkit/ReadinessFlow';
import { ReadinessResults } from '../components/toolkit/ReadinessResults';
import { PageHero } from '../components/ui/PageHero';

export default function Readiness() {
  const assessment = content.assessment;
  const total = assessment.questions.length;
  const [params, setParams] = useSearchParams();
  const raw = params.get('a') ?? '';

  const answers = useMemo(() => decodeAnswers(assessment, raw), [assessment, raw]);
  const encoded = useMemo(() => encodeAnswers(assessment, answers), [assessment, answers]);
  const [step, setStep] = useState(() => firstUnanswered(assessment, decodeAnswers(assessment, raw)));
  const result = useMemo(() => scoreReadiness(assessment, answers), [assessment, answers]);
  const showResults = result.complete && step >= total;

  const writeAnswers = useCallback(
    (next: string) => {
      setParams(
        (prev) => {
          const out = new URLSearchParams(prev);
          if (/^-*$/.test(next)) out.delete('a');
          else out.set('a', next);
          return out;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const onAnswer = useCallback(
    (questionId: string, option: number) => writeAnswers(encodeAnswers(assessment, { ...answers, [questionId]: option })),
    [assessment, answers, writeAnswers],
  );

  const tracked = useRef(false);
  useEffect(() => {
    if (showResults && !tracked.current) {
      tracked.current = true;
      track('readiness-completed');
    }
  }, [showResults]);

  const topRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    topRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }, [showResults]);

  const minutes = estimateMinutes(total);

  return (
    <>
      <PageHero
        eyebrow="Toolkit"
        title="Readiness assessment"
        lede={`${total} short questions about how your team works today. About ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}, no email needed, and your answers stay in this page's address so a result can be shared.`}
        compact
      />
      <div ref={topRef} className="container-base scroll-mt-20 py-10 md:py-14">
        {showResults ? (
          <ReadinessResults
            assessment={assessment}
            result={result}
            encoded={encoded}
            onEdit={() => setStep(0)}
            onRetake={() => {
              writeAnswers('');
              setStep(0);
            }}
          />
        ) : (
          <div className="mx-auto max-w-3xl">
            <ReadinessFlow
              assessment={assessment}
              answers={answers}
              step={Math.min(step, total - 1)}
              onAnswer={onAnswer}
              onStep={setStep}
              complete={result.complete}
            />
          </div>
        )}
      </div>
    </>
  );
}
