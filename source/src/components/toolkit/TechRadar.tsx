import { useRef, useState, type KeyboardEvent } from 'react';
import type { Radar } from '../../content/schema';
import { quadrantCorner, stepId, type RadarLayout } from '../../engine/learn/ui';
import { cx } from '../../lib/cx';
import { dotStyle } from './radarStyles';

interface TechRadarProps {
  radar: Radar;
  layout: RadarLayout;
  /** Ids that pass the current filters; the rest are dimmed and skipped by the keyboard. */
  matches: ReadonlySet<string>;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  className?: string;
}

/** A quarter disc from the horizontal axis to the vertical axis in the given corner. */
function sectorPath(cx: number, cy: number, r: number, sx: number, sy: number) {
  return `M ${cx} ${cy} L ${cx + sx * r} ${cy} A ${r} ${r} 0 0 ${sx * sy === 1 ? 1 : 0} ${cx} ${cy + sy * r} Z`;
}

export function TechRadar({ radar, layout, matches, selectedId, onSelect, className }: TechRadarProps) {
  const { size, cx: ox, cy: oy, radius, dotRadius, ringRadii, points } = layout;
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const nodes = useRef(new Map<string, SVGGElement>());

  const items = new Map(radar.items.map((i) => [i.id, i]));
  const ringLabel = new Map(radar.rings.map((r) => [r.id, r.label]));
  const quadrantLabel = new Map(radar.quadrants.map((q) => [q.id, q.label]));
  const order = points.filter((p) => matches.has(p.id)).map((p) => p.id);
  const stop = [focusId, selectedId].find((id): id is string => id !== null && order.includes(id)) ?? order[0] ?? null;
  const labelled = hoverId ?? focusId ?? selectedId;
  const labelPoint = labelled ? layout.byId.get(labelled) : undefined;
  const labelItem = labelled ? items.get(labelled) : undefined;

  const move = (id: string | null) => {
    if (!id) return;
    setFocusId(id);
    nodes.current.get(id)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<SVGGElement>, id: string) => {
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        e.preventDefault();
        move(stepId(order, id, 1));
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        e.preventDefault();
        move(stepId(order, id, -1));
        break;
      case 'Home':
        e.preventDefault();
        move(order[0] ?? null);
        break;
      case 'End':
        e.preventDefault();
        move(order[order.length - 1] ?? null);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        onSelect(id === selectedId ? null : id);
        break;
      case 'Escape':
        if (selectedId) {
          e.preventDefault();
          onSelect(null);
        }
        break;
    }
  };

  return (
    <figure className={className}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        role="group"
        aria-label={`Technology radar with ${radar.items.length} technologies in ${radar.rings.length} rings and ${radar.quadrants.length} quadrants. Use the arrow keys to move between technologies and Enter to open one. The list view has the same information as text.`}
        className="block h-auto w-full touch-manipulation select-none"
        onClick={(e) => {
          if (e.target === e.currentTarget) onSelect(null);
        }}
      >
        {radar.quadrants.map((q, qi) => {
          const { sx, sy } = quadrantCorner(qi);
          return (
            <path
              key={q.id}
              d={sectorPath(ox, oy, radius, sx, sy)}
              className={qi % 2 === 0 ? 'fill-panel' : 'fill-panel-alt'}
            />
          );
        })}

        {ringRadii.map((r, i) => (
          <circle key={radar.rings[i]?.id ?? i} cx={ox} cy={oy} r={r} className="fill-none stroke-rule-strong" />
        ))}
        <line x1={ox - radius} y1={oy} x2={ox + radius} y2={oy} className="stroke-rule-strong" />
        <line x1={ox} y1={oy - radius} x2={ox} y2={oy + radius} className="stroke-rule-strong" />

        {radar.rings.map((ring, i) => {
          const inner = i === 0 ? 0 : ringRadii[i - 1];
          return (
            <text
              key={ring.id}
              x={ox}
              y={oy - (inner + ringRadii[i]) / 2 + 4}
              textAnchor="middle"
              className="pointer-events-none fill-ink-muted font-mono text-[11px] uppercase tracking-wider [paint-order:stroke] stroke-panel stroke-[4px] max-sm:hidden"
            >
              {ring.label}
            </text>
          );
        })}

        {radar.quadrants.map((q, qi) => {
          const { sx, sy } = quadrantCorner(qi);
          return (
            <text
              key={q.id}
              x={ox + sx * (size / 2 - 6)}
              y={oy + sy * (size / 2 - 10) + (sy > 0 ? 0 : 8)}
              textAnchor={sx > 0 ? 'end' : 'start'}
              className="pointer-events-none fill-ink font-mono text-[12px] font-medium uppercase tracking-wider max-sm:hidden"
            >
              {q.label}
            </text>
          );
        })}

        {points.map((p) => {
          const item = items.get(p.id);
          if (!item) return null;
          const active = matches.has(p.id);
          const style = dotStyle(p.ringIndex);
          const selected = p.id === selectedId;
          const text = `${p.number}. ${item.label}, ${ringLabel.get(item.ring)}, ${quadrantLabel.get(item.quadrant)}`;
          return (
            <g
              key={p.id}
              ref={(node) => {
                if (node) nodes.current.set(p.id, node);
                else nodes.current.delete(p.id);
              }}
              transform={`translate(${p.x} ${p.y})`}
              role={active ? 'button' : undefined}
              aria-label={active ? text : undefined}
              aria-pressed={active ? selected : undefined}
              aria-hidden={active ? undefined : true}
              tabIndex={active ? (p.id === stop ? 0 : -1) : undefined}
              onClick={active ? () => onSelect(selected ? null : p.id) : undefined}
              onKeyDown={active ? (e) => onKeyDown(e, p.id) : undefined}
              onFocus={active ? () => setFocusId(p.id) : undefined}
              onBlur={active ? () => setFocusId((cur) => (cur === p.id ? null : cur)) : undefined}
              onPointerEnter={active ? () => setHoverId(p.id) : undefined}
              onPointerLeave={active ? () => setHoverId((cur) => (cur === p.id ? null : cur)) : undefined}
              className={cx(
                'group outline-none transition-opacity duration-200 motion-reduce:transition-none',
                active ? 'cursor-pointer' : 'pointer-events-none opacity-20',
              )}
            >
              <circle r={dotRadius + 4} className="fill-transparent" />
              <circle
                r={dotRadius + 5}
                className={cx(
                  'fill-none stroke-focus stroke-2 opacity-0 group-focus-visible:opacity-100',
                  selected && 'stroke-ink opacity-100',
                )}
              />
              <circle r={dotRadius} className={style.circle} />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                className={cx('pointer-events-none font-mono text-[11px] font-semibold', style.text)}
              >
                {p.number}
              </text>
            </g>
          );
        })}

        {labelPoint && labelItem && (
          <text
            x={labelPoint.x + (labelPoint.x > size * 0.55 ? -(dotRadius + 9) : dotRadius + 9)}
            y={labelPoint.y}
            textAnchor={labelPoint.x > size * 0.55 ? 'end' : 'start'}
            dominantBaseline="central"
            className="pointer-events-none fill-ink text-[14px] font-semibold [paint-order:stroke] stroke-canvas stroke-[6px] [stroke-linejoin:round]"
          >
            {labelItem.label}
          </text>
        )}
      </svg>
      <figcaption className="sr-only">
        Items are numbered. Rings from the centre outward: {radar.rings.map((r) => r.label).join(', ')}.
      </figcaption>
    </figure>
  );
}
