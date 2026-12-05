import { m, useReducedMotion } from 'framer-motion';
import { gaugeArcs, polarPoint } from '../../engine/learn/ui';
import { cx } from '../../lib/cx';

interface GaugeChartProps {
  /** 0 to 100. */
  value: number;
  /** Level boundaries (0 to 100) drawn as ticks on the arc. */
  ticks?: readonly number[];
  /** Spoken description, e.g. "Overall readiness 62 out of 100, level Established". */
  label: string;
  className?: string;
}

const CX = 110;
const CY = 110;
const R = 84;
const SWEEP = 270;

/** Dial gauge for one 0 to 100 score. The number is printed in the middle, so colour is never the only cue. */
export function GaugeChart({ value, ticks = [], label, className }: GaugeChartProps) {
  const reduce = useReducedMotion();
  const arcs = gaugeArcs(value, CX, CY, R, SWEEP);

  return (
    <svg viewBox="0 0 220 200" role="img" aria-label={label} className={cx('block w-full max-w-64', className)}>
      <path d={arcs.track} fill="none" strokeWidth={14} strokeLinecap="butt" className="stroke-mat" />
      {ticks.map((tick) => {
        const angle = arcs.start + (SWEEP * tick) / 100;
        const a = polarPoint(CX, CY, R - 11, angle);
        const b = polarPoint(CX, CY, R + 11, angle);
        return <line key={tick} x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={2} className="stroke-canvas" />;
      })}
      {arcs.value && (
        <m.path
          key={arcs.value}
          d={arcs.value}
          fill="none"
          strokeWidth={14}
          strokeLinecap="butt"
          className="stroke-accent"
          initial={{ pathLength: reduce ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: reduce ? 0 : 0.9, ease: [0.4, 0, 0.2, 1] }}
        />
      )}
      <text x={CX} y={CY + 8} textAnchor="middle" className="fill-ink font-mono text-5xl font-medium" fontSize={46}>
        {Math.round(value)}
      </text>
      <text x={CX} y={CY + 30} textAnchor="middle" className="fill-ink-muted font-mono" fontSize={11} letterSpacing="0.08em">
        OUT OF 100
      </text>
    </svg>
  );
}
