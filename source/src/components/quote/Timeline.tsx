import { m } from 'framer-motion';
import { formatDate } from '../../engine/pricing';
import type { TimelinePhase } from '../../engine/pricing';
import { phaseBars } from '../../engine/pricing/ui';

/** The engagement as dated phases, drawn as bars on a shared axis. Dates come from the engine, not from this component. */
export function Timeline({ phases }: { phases: readonly TimelinePhase[] }) {
  const bars = phaseBars(phases);
  if (bars.length === 0) return null;
  return (
    <ol className="space-y-3">
      {bars.map((bar, i) => (
        <li key={bar.id}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-medium text-ink">
              <span className="mr-2 font-mono text-xs text-ink-muted">{String(i + 1).padStart(2, '0')}</span>
              {bar.label}
            </span>
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {formatDate(bar.startDate)} to {formatDate(bar.endDate)}
            </span>
          </div>
          <div aria-hidden className="relative mt-1.5 h-2 rounded-xs bg-mat">
            <m.div
              className="absolute inset-y-0 rounded-xs bg-accent"
              initial={false}
              animate={{ left: `${bar.left}%`, width: `${bar.width}%` }}
              transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}
