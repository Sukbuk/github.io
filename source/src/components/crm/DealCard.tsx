import { memo, type DragEvent } from 'react';
import { cx } from '../../lib/cx';
import { formatMoney, formatDate } from '../../engine/pricing';
import { dueLabel, DRAG_MIME, type DealRow } from '../../engine/crm/ui';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { BandChip, Flag } from './bits';

interface DealCardProps {
  row: DealRow;
  now: Date;
  dragging: boolean;
  onOpen: (id: string) => void;
  onMove: (id: string) => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
}

export const DealCard = memo(function DealCard({ row, now, dragging, onOpen, onMove, onDragStart, onDragEnd }: DealCardProps) {
  const { deal, stage, account, band, stale, idleDays, nextTask, overdueTask } = row;
  const due = nextTask ? dueLabel(nextTask.due, now) : null;

  const start = (e: DragEvent<HTMLElement>) => {
    e.dataTransfer.setData(DRAG_MIME, deal.id);
    e.dataTransfer.setData('text/plain', deal.title);
    e.dataTransfer.effectAllowed = 'move';
    onDragStart(deal.id);
  };

  return (
    <li>
      <article
        draggable
        onDragStart={start}
        onDragEnd={onDragEnd}
        className={cx(
          'rounded-lg border bg-panel p-3 transition-[border-color,box-shadow,opacity] duration-150 md:cursor-grab md:active:cursor-grabbing',
          dragging ? 'border-accent opacity-50' : 'border-rule hover:border-rule-strong hover:shadow-halo-hover',
        )}
      >
        <div className="flex items-start gap-2">
          <button
            type="button"
            onClick={() => onOpen(deal.id)}
            className="min-h-11 min-w-0 flex-1 py-2 text-left text-sm font-semibold leading-snug hover:text-accent-ink"
          >
            {deal.title}
          </button>
          <Icon name="grip" className="mt-3.5 hidden shrink-0 text-icon md:block" />
        </div>

        <p className="-mt-1 truncate text-xs text-ink-muted">{account}</p>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-sm font-medium tabular-nums">
            {formatMoney(deal.value)}
            {deal.mrr > 0 && <span className="ml-1 text-xs text-ink-muted">+{formatMoney(deal.mrr, { compact: true })}/mo</span>}
          </span>
          <BandChip band={band} score={deal.score} />
        </div>

        {(stale || overdueTask) && stage?.kind === 'open' && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {stale && (
              <Flag tone="warn" icon="hourglass">
                Idle {idleDays} d
              </Flag>
            )}
            {overdueTask && (
              <Flag tone="error" icon="alert">
                Task overdue
              </Flag>
            )}
          </div>
        )}

        {stage?.kind === 'open' && nextTask && due && (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-muted">
            <Icon name="clock" className="mt-0.5 shrink-0" />
            <span className="min-w-0">
              <span className={cx('font-mono font-medium', due.tone === 'overdue' ? 'text-error-ink' : due.tone === 'today' ? 'text-warn-ink' : 'text-ink')}>{due.text}</span>
              {': '}
              {nextTask.title}
            </span>
          </p>
        )}
        {stage?.kind === 'won' && deal.closedAt && <p className="mt-2 text-xs text-success-ink">Won {formatDate(deal.closedAt.slice(0, 10))}</p>}
        {stage?.kind === 'lost' && deal.lostReason && <p className="mt-2 text-xs text-ink-muted">Lost: {deal.lostReason}</p>}

        <Button variant="secondary" icon="arrow-right" className="mt-3 w-full" onClick={() => onMove(deal.id)}>
          <span>
            Move to<span aria-hidden>...</span>
            <span className="sr-only"> another stage: {deal.title}</span>
          </span>
        </Button>
      </article>
    </li>
  );
});
