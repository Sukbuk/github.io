import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ROI_EXAMPLE, calcRoi, formatMoney } from '../engine/pricing';
import type { RoiInput } from '../engine/pricing';
import { paybackLabel, roiFromParams, roiToParams } from '../engine/pricing/ui';
import { track } from '../engine/react/instances';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Icon } from '../components/Icon';
import { Panel } from '../components/Panel';
import { RoiCta } from '../components/pricing/RoiCta';
import { RoiInputs } from '../components/pricing/RoiInputs';
import { RoiResults } from '../components/pricing/RoiResults';
import { CopyButton } from '../components/ui/CopyButton';
import { CtaBand } from '../components/ui/CtaBand';
import { PageHero } from '../components/ui/PageHero';

/**
 * Automation ROI calculator. The numbers live in the URL (only the ones you changed), so any result is a
 * link you can send to someone. Everything shown is illustrative: it starts from an example and says so.
 */
export default function Roi() {
  const [params, setParams] = useSearchParams();
  const [input, setInput] = useState<RoiInput>(() => roiFromParams(params, ROI_EXAMPLE));
  const result = useMemo(() => calcRoi(input), [input]);
  const paramsRef = useRef(params);
  const tracked = useRef(false);

  useEffect(() => {
    paramsRef.current = params;
  });

  useEffect(() => {
    const next = roiToParams(input, ROI_EXAMPLE, paramsRef.current);
    if (next.toString() === paramsRef.current.toString()) return;
    const id = window.setTimeout(() => setParams(next, { replace: true }), 250);
    return () => window.clearTimeout(id);
  }, [input, setParams]);

  const change = (patch: Partial<RoiInput>) => {
    setInput((prev) => ({ ...prev, ...patch }));
    if (!tracked.current) {
      tracked.current = true;
      track('roi-calculated');
    }
  };

  const isExample = roiToParams(input, ROI_EXAMPLE).toString() === '';
  const shareLink = () => {
    const query = roiToParams(input, ROI_EXAMPLE).toString();
    return `${window.location.origin}${window.location.pathname}${query ? `?${query}` : ''}`;
  };

  const { months, net } = result.horizon;

  return (
    <>
      <PageHero
        compact
        eyebrow="Toolkit"
        title="Will the automation pay for itself?"
        lede="The question behind most automation projects is how long until the savings cover the cost. Start from the example, swap in your own numbers, and share the link."
        actions={
          <Button to="/toolkit" variant="ghost" icon="arrow-left">
            All tools
          </Button>
        }
      />

      <div aria-hidden className="sticky top-14 z-20 border-b border-rule bg-canvas/95 backdrop-blur lg:hidden print:hidden">
        <div className="container-base flex items-center justify-between gap-4 py-2">
          <p className="flex items-baseline gap-2">
            <span className="spec-label">Payback</span>
            <span className="font-mono text-base font-medium tabular-nums text-accent-ink">{paybackLabel(result.paybackMonths)}</span>
          </p>
          <p className="flex items-baseline gap-2">
            <span className="spec-label">{`Net, ${months} mo`}</span>
            <span className="font-mono text-base font-medium tabular-nums text-ink">{formatMoney(net)}</span>
          </p>
        </div>
      </div>

      <section aria-label="ROI calculator" className="container-base py-8 pb-14 md:pb-20">
        <div className="grid gap-8 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start xl:grid-cols-[24rem_minmax(0,1fr)]">
          <aside aria-label="Your numbers" className="scroll-thin lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100dvh-5.5rem)] lg:overflow-y-auto">
            <Panel>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl">Your numbers</h2>
                <Button variant="ghost" icon="reset" onClick={() => setInput(ROI_EXAMPLE)} disabled={isExample}>
                  Reset
                </Button>
              </div>
              {isExample && (
                <p className="mb-6 flex items-start gap-2 rounded-sm border border-rule bg-panel-alt p-3 text-sm text-ink-muted">
                  <Icon name="info" className="mt-0.5 shrink-0 text-icon" />
                  <span>
                    <Chip variant="muted">Example</Chip> These are example numbers. Replace them with yours.
                  </span>
                </p>
              )}
              <RoiInputs input={input} onChange={change} />
              <div className="mt-8 border-t border-rule pt-5">
                <CopyButton text={shareLink} label="Copy a link to these numbers" done="Link copied" size="md" />
              </div>
            </Panel>
          </aside>

          <div className="min-w-0 space-y-6">
            <RoiResults input={input} result={result} />
            <RoiCta buildCost={input.buildCost} />
          </div>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
