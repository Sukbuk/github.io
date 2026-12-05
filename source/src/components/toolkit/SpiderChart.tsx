import { m, useReducedMotion } from 'framer-motion';
import { axisAngles, pointsAttr, polarPoint, spiderPoints } from '../../engine/learn/ui';
import { cx } from '../../lib/cx';

interface SpiderChartProps {
  dimensions: readonly { id: string; label: string; score: number }[];
  /** Spoken description listing every value; the same numbers appear in the list beside the chart. */
  label: string;
  className?: string;
}

const CX = 220;
const CY = 160;
const R = 96;
const RINGS = [25, 50, 75, 100];

/** Radar (spider) chart of per-dimension scores from 0 to 100. */
export function SpiderChart({ dimensions, label, className }: SpiderChartProps) {
  const reduce = useReducedMotion();
  const count = dimensions.length;
  const angles = axisAngles(count);
  const data = spiderPoints(
    dimensions.map((d) => d.score),
    CX,
    CY,
    R,
  );
  const ring = (percent: number) => pointsAttr(spiderPoints(Array(count).fill(percent), CX, CY, R));

  return (
    <svg viewBox="0 0 440 320" role="img" aria-label={label} className={cx('block w-full max-w-md', className)}>
      {RINGS.map((percent) => (
        <polygon key={percent} points={ring(percent)} fill="none" strokeWidth={1} className="stroke-rule-strong" />
      ))}
      {angles.map((angle) => {
        const end = polarPoint(CX, CY, R, angle);
        return <line key={angle} x1={CX} y1={CY} x2={end.x} y2={end.y} strokeWidth={1} className="stroke-rule" />;
      })}

      <m.polygon
        points={pointsAttr(data)}
        strokeWidth={2}
        strokeLinejoin="round"
        className="fill-accent/20 stroke-accent"
        initial={{ opacity: reduce ? 1 : 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reduce ? 0 : 0.5 }}
      />
      {data.map((point, i) => (
        <circle key={dimensions[i].id} cx={point.x} cy={point.y} r={4} className="fill-accent stroke-canvas" strokeWidth={2} />
      ))}

      {dimensions.map((d, i) => {
        const anchor = polarPoint(CX, CY, R + 16, angles[i]);
        const sin = Math.sin((angles[i] * Math.PI) / 180);
        const cos = Math.cos((angles[i] * Math.PI) / 180);
        const textAnchor = sin > 0.3 ? 'start' : sin < -0.3 ? 'end' : 'middle';
        const dy = cos > 0.3 ? -2 : cos < -0.3 ? 14 : 4;
        return (
          <text key={d.id} x={anchor.x} y={anchor.y + dy} textAnchor={textAnchor} fontSize={13} className="fill-ink font-sans font-medium">
            {d.label}
            <tspan className="fill-ink-muted font-mono" fontSize={12} dx={6}>
              {d.score}
            </tspan>
          </text>
        );
      })}
    </svg>
  );
}
