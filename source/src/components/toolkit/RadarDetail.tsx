import { content } from '../../content';
import type { Radar, RadarItem } from '../../content/schema';
import { features } from '../../engine/react/instances';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { dotStyle } from './radarStyles';

function RingGlyph({ ringIndex, number }: { ringIndex: number; number?: number }) {
  const style = dotStyle(ringIndex);
  return (
    <svg viewBox="-14 -14 28 28" aria-hidden className="size-7 shrink-0">
      <circle r={11} className={style.circle} />
      {number !== undefined && (
        <text textAnchor="middle" dominantBaseline="central" className={`font-mono text-[11px] font-semibold ${style.text}`}>
          {number}
        </text>
      )}
    </svg>
  );
}

interface RadarDetailProps {
  radar: Radar;
  item: RadarItem;
  number: number;
  onClose: () => void;
  /** Hide the heading when a surrounding dialog already shows it. */
  showHeading?: boolean;
}

export function RadarDetail({ radar, item, number, onClose, showHeading = true }: RadarDetailProps) {
  const ringIndex = radar.rings.findIndex((r) => r.id === item.ring);
  const ring = radar.rings[ringIndex];
  const quadrant = radar.quadrants.find((q) => q.id === item.quadrant);

  return (
    <div className="space-y-5" aria-live="polite">
      <div className="flex items-start gap-3">
        <RingGlyph ringIndex={ringIndex} number={number} />
        <div className="min-w-0">
          {showHeading && <h3 className="text-xl">{item.label}</h3>}
          <div className={showHeading ? 'mt-2 flex flex-wrap gap-2' : 'flex flex-wrap gap-2'}>
            <Chip variant="accent">{ring?.label ?? item.ring}</Chip>
            <Chip variant="muted">{quadrant?.label ?? item.quadrant}</Chip>
          </div>
        </div>
      </div>

      <div>
        <p className="spec-label">Why it sits here</p>
        <p className="mt-1.5 text-ink">{item.note}</p>
      </div>

      {ring && (
        <div>
          <p className="spec-label">What {ring.label} means</p>
          <p className="mt-1.5 text-sm text-ink-muted">{ring.description}</p>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-t border-rule pt-4">
        <Button variant="ghost" icon="x" onClick={onClose}>
          Close details
        </Button>
        {features.booking && (
          <Button to={content.engine.nav.secondaryCta.to} variant="secondary" icon="calendar">
            Talk it through
          </Button>
        )}
      </div>
    </div>
  );
}

/** Shown beside the radar until something is selected: how to read it. */
export function RadarLegend({ radar }: { radar: Radar }) {
  return (
    <div>
      <p className="spec-label">How to read it</p>
      <p className="mt-2 text-ink-muted">
        The closer to the centre, the more readily we would recommend it. Choose a numbered dot, or use the arrow keys, to
        see why it is where it is.
      </p>
      <ul className="mt-5 space-y-4">
        {radar.rings.map((ring, i) => (
          <li key={ring.id} className="flex gap-3">
            <RingGlyph ringIndex={i} />
            <div>
              <p className="font-semibold">{ring.label}</p>
              <p className="text-sm text-ink-muted">{ring.description}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
