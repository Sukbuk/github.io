import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { content } from '../content';
import { filterRadar, groupRadar, layoutRadar } from '../engine/learn/ui';
import { Icon } from '../components/Icon';
import { Panel } from '../components/Panel';
import { RadarDetail, RadarLegend } from '../components/toolkit/RadarDetail';
import { RadarFilters } from '../components/toolkit/RadarFilters';
import { RadarList } from '../components/toolkit/RadarList';
import { TechRadar } from '../components/toolkit/TechRadar';
import { useMediaQuery } from '../components/toolkit/useMediaQuery';
import { CtaBand } from '../components/ui/CtaBand';
import { Dialog } from '../components/ui/Dialog';
import { PageHero } from '../components/ui/PageHero';
import { Segmented } from '../components/ui/Segmented';

type View = 'radar' | 'list';

export default function Radar() {
  const radar = content.radar;
  const [params, setParams] = useSearchParams();
  const wide = useMediaQuery('(min-width: 1024px)');

  const known = (value: string | null, list: { id: string }[]) => (value && list.some((x) => x.id === value) ? value : null);
  const quadrant = known(params.get('quadrant'), radar.quadrants);
  const ring = known(params.get('ring'), radar.rings);
  const query = params.get('q') ?? '';
  const view: View = params.get('view') === 'list' ? 'list' : 'radar';
  const itemId = known(params.get('item'), radar.items);

  const layout = useMemo(() => layoutRadar(radar), [radar]);
  const matches = useMemo(() => filterRadar(radar, { quadrant, ring, query }), [radar, quadrant, ring, query]);
  const groups = useMemo(() => groupRadar(radar, layout, matches), [radar, layout, matches]);

  const selected = itemId && matches.has(itemId) ? radar.items.find((i) => i.id === itemId) : undefined;
  const selectedNumber = selected ? (layout.byId.get(selected.id)?.number ?? 0) : 0;

  const update = useCallback(
    (changes: Record<string, string | null>) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const select = useCallback((id: string | null) => update({ item: id }), [update]);

  return (
    <>
      <PageHero
        eyebrow="Toolkit"
        title="Technology radar"
        lede="What we would adopt, trial, assess or hold across platforms, languages, techniques and tooling, and why."
        compact
      />

      <div className="container-base py-10 md:py-14">
        <Panel tone="alt" className="flex items-start gap-3 p-4 md:p-5">
          <Icon name="info" size={16} className="mt-0.5 shrink-0 text-accent-ink" />
          <p className="text-sm text-ink-muted">
            <span className="font-semibold text-ink">One person&apos;s opinion.</span> This radar is {content.site.name}&apos;s own view
            from client work, not a survey, a vendor ranking or a recommendation for every situation. Placement can change as
            tools and projects do.
          </p>
        </Panel>

        <div className="mt-8 space-y-6">
          <RadarFilters
            radar={radar}
            quadrant={quadrant}
            ring={ring}
            query={query}
            shown={matches.size}
            onQuadrant={(id) => update({ quadrant: id })}
            onRing={(id) => update({ ring: id })}
            onQuery={(q) => update({ q: q || null })}
            onReset={() => update({ quadrant: null, ring: null, q: null })}
          />

          <Segmented<View>
            label="View"
            value={view}
            onChange={(v) => update({ view: v === 'list' ? 'list' : null })}
            options={[
              { value: 'radar', label: 'Radar', hint: 'Visual' },
              { value: 'list', label: 'List', hint: 'Text, with reasons' },
            ]}
            className="max-w-sm"
          />
        </div>

        <div className="mt-8">
          {matches.size === 0 ? (
            <Panel className="text-center">
              <h2 className="text-xl">Nothing matches those filters</h2>
              <p className="mt-2 text-ink-muted">Try a shorter search or clear a quadrant or ring.</p>
            </Panel>
          ) : view === 'list' ? (
            <RadarList groups={groups} onShow={(id) => update({ view: null, item: id })} />
          ) : (
            <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <TechRadar
                radar={radar}
                layout={layout}
                matches={matches}
                selectedId={selected?.id ?? null}
                onSelect={select}
                className="mx-auto w-full max-w-[44rem]"
              />
              <Panel as="aside" aria-label="Technology details" className="hidden lg:sticky lg:top-20 lg:block">
                {selected ? (
                  <RadarDetail radar={radar} item={selected} number={selectedNumber} onClose={() => select(null)} />
                ) : (
                  <RadarLegend radar={radar} />
                )}
              </Panel>
              <p className="text-sm text-ink-muted lg:hidden">
                Dots are small on a phone. Choose one for its reason, or switch to the list view.
              </p>
            </div>
          )}
        </div>
      </div>

      {!wide && view === 'radar' && (
        <Dialog
          open={Boolean(selected)}
          onClose={() => select(null)}
          title={selected?.label ?? 'Technology details'}
          className="mb-0 mt-auto w-full max-w-none rounded-b-none"
        >
          {selected && (
            <div className="p-5 pb-safe">
              <RadarDetail radar={radar} item={selected} number={selectedNumber} onClose={() => select(null)} showHeading={false} />
            </div>
          )}
        </Dialog>
      )}

      <CtaBand />
    </>
  );
}
