import { useState } from 'react';
import { formatMoney } from '../../engine/pricing';
import { moveOptions, resolveMove } from '../../engine/crm/ui';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Dialog } from '../ui/Dialog';
import { cx } from '../../lib/cx';
import { SelectField, StageChip } from './bits';
import { useCrm } from './context';

/**
 * One dialog behind every way of moving a deal (drag and drop, the "Move to..." button, the drawer's
 * stage select). Open stages move straight away; "lost" asks for a reason and "won" asks to confirm.
 */
export function MoveFlowDialog() {
  const { moveFlow, state, closeMoveFlow } = useCrm();
  const deal = moveFlow ? state.deals.find((d) => d.id === moveFlow.dealId) : undefined;
  const open = Boolean(moveFlow && deal);
  const title = !moveFlow || !deal ? 'Move deal' : moveFlow.stageId === null ? `Move ${deal.title}` : 'Confirm the move';

  return (
    <Dialog open={open} onClose={closeMoveFlow} title={title} className="w-[min(92vw,30rem)]">
      {moveFlow && deal && <MoveBody dealId={deal.id} />}
    </Dialog>
  );
}

function MoveBody({ dealId }: { dealId: string }) {
  const { moveFlow, state, crm, closeMoveFlow, chooseMoveStage, commitMove } = useCrm();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const deal = state.deals.find((d) => d.id === dealId);
  if (!moveFlow || !deal) return null;

  if (moveFlow.stageId === null) {
    return (
      <div className="p-5">
        <p className="text-sm text-ink-muted">Choose the stage for this deal. Moving to Lost asks for a reason; moving to Won asks you to confirm.</p>
        <ul className="mt-4 grid gap-2">
          {moveOptions(crm, deal).map(({ stage, current, outcome }) => (
            <li key={stage.id}>
              <button
                type="button"
                disabled={current}
                onClick={() => chooseMoveStage(stage.id)}
                className={cx(
                  'flex min-h-11 w-full items-center justify-between gap-3 rounded-sm border px-3 py-2 text-left transition-colors duration-150',
                  current ? 'border-rule bg-panel-alt text-ink-muted' : 'border-rule-strong hover:border-accent-ink hover:bg-panel-alt',
                )}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <StageChip stage={stage} />
                    {current && <span className="font-mono text-xs font-medium text-ink-muted">Current</span>}
                  </span>
                  <span className="mt-1 block text-sm text-ink-muted">{stage.hint}</span>
                </span>
                {outcome.kind === 'lost' || outcome.kind === 'won' ? (
                  <span className="spec-label shrink-0">{outcome.kind === 'lost' ? 'Asks why' : 'Asks to confirm'}</span>
                ) : (
                  !current && <Icon name="arrow-right" className="shrink-0 text-icon" />
                )}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-end">
          <Button variant="secondary" onClick={closeMoveFlow}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  const outcome = resolveMove(crm, deal, moveFlow.stageId);
  if (outcome.kind !== 'lost' && outcome.kind !== 'won') return null;
  const stage = outcome.stage;
  const lost = outcome.kind === 'lost';
  const problem = lost && touched && reason === '' ? 'Choose why the deal was lost; it feeds the lost-reasons report.' : undefined;

  const confirm = () => {
    if (lost && reason === '') {
      setTouched(true);
      return;
    }
    if (commitMove(deal.id, stage.id, lost ? reason : undefined)) closeMoveFlow();
  };

  return (
    <div className="space-y-4 p-5">
      <p className="text-sm leading-relaxed">
        {lost ? (
          <>
            Mark <strong>{deal.title}</strong> ({formatMoney(deal.value)}) as <strong>{stage.label}</strong>. It leaves the open pipeline and the forecast.
          </>
        ) : (
          <>
            Mark <strong>{deal.title}</strong> as <strong>{stage.label}</strong>. {formatMoney(deal.value)}
            {deal.mrr > 0 ? ` and ${formatMoney(deal.mrr)} a month` : ''} will count as won revenue.
          </>
        )}
      </p>
      {lost && (
        <SelectField
          label="Lost reason"
          required
          value={reason}
          onChange={(v) => {
            setReason(v);
            setTouched(true);
          }}
          error={problem}
          options={[{ value: '', label: 'Choose a reason' }, ...crm.lostReasons.map((r) => ({ value: r, label: r }))]}
        />
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {moveFlow.fromMenu && (
          <Button variant="ghost" icon="arrow-left" onClick={() => chooseMoveStage(null)}>
            Other stage
          </Button>
        )}
        <Button variant="secondary" onClick={closeMoveFlow}>
          Cancel
        </Button>
        <Button onClick={confirm}>{lost ? `Mark as ${stage.label.toLowerCase()}` : `Confirm ${stage.label.toLowerCase()}`}</Button>
      </div>
    </div>
  );
}
