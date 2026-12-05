import type { RadarGroup } from '../../engine/learn/ui';
import { Button } from '../Button';
import { Chip } from '../Chip';

interface RadarListProps {
  groups: RadarGroup[];
  /** Jump to this item on the radar. */
  onShow: (id: string) => void;
}

/** The same information as the radar, as plain text: always available, and the better view on a small screen. */
export function RadarList({ groups, onShow }: RadarListProps) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {groups.map((group) => {
        const shown = group.items.filter((i) => i.matches);
        const headingId = `radar-group-${group.quadrantId}`;
        return (
          <section key={group.quadrantId} aria-labelledby={headingId}>
            <h3 id={headingId} className="flex items-baseline justify-between gap-3 border-b border-rule-strong pb-2 text-lg">
              {group.label}
              <span className="font-mono text-sm text-ink-muted">
                {shown.length} of {group.items.length}
              </span>
            </h3>
            {shown.length === 0 ? (
              <p className="py-4 text-ink-muted">Nothing here matches the current filters.</p>
            ) : (
              <ul className="divide-y divide-rule">
                {shown.map(({ item, number, ringLabel }) => (
                  <li key={item.id} className="py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-baseline gap-3">
                        <span className="spec-value w-6 shrink-0 text-right">{number}</span>
                        <p className="font-semibold">{item.label}</p>
                      </div>
                      <Chip variant="accent">{ringLabel}</Chip>
                    </div>
                    <p className="mt-1.5 pl-9 text-sm text-ink-muted">{item.note}</p>
                    <div className="mt-2 pl-9">
                      <Button variant="ghost" icon="radar" onClick={() => onShow(item.id)}>
                        <span aria-hidden>Show on radar</span>
                        <span className="sr-only">Show {item.label} on the radar</span>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
