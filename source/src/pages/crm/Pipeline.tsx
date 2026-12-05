import { useCallback, useDeferredValue, useMemo, useState, type DragEvent } from 'react';
import { cx } from '../../lib/cx';
import { content } from '../../content';
import { formatMoney, formatDate } from '../../engine/pricing';
import {
  boardColumns,
  CRM_PATHS,
  dealRows,
  DRAG_MIME,
  hasFilters,
  nextSort,
  NO_FILTERS,
  plural,
  relativeTime,
  sortRows,
  type BoardColumn,
  type DealFilters,
  type DealRow,
  type Sort,
  type SortKey,
} from '../../engine/crm/ui';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { BandChip, EmptyState, Flag, IconButton, PageTitle, SelectField, StageChip, ToggleGroup } from '../../components/crm/bits';
import { DealCard } from '../../components/crm/DealCard';
import { useCrm } from '../../components/crm/context';
import { useMedia } from '../../components/crm/hooks';

type View = 'board' | 'list';

export default function Pipeline() {
  const { state, crm, now, openDeal, openMoveMenu, openQuickAdd } = useCrm();
  const wide = useMedia('(min-width: 768px)');
  const [view, setView] = useState<View>('board');
  const [filters, setFilters] = useState<DealFilters>(NO_FILTERS);
  const [sort, setSort] = useState<Sort>({ key: 'touched', dir: 'desc' });
  const [mobileStage, setMobileStage] = useState(() => crm.stages[0]?.id ?? '');

  const deferred = useDeferredValue(filters);
  const columns = useMemo(() => boardColumns(state, crm, deferred, now), [state, crm, deferred, now]);
  const rows = useMemo(() => dealRows(state, crm, deferred, now), [state, crm, deferred, now]);
  const sorted = useMemo(() => sortRows(rows, sort), [rows, sort]);

  const live = state.deals.filter((d) => !d.archived).length;
  const filtered = hasFilters(filters);
  const set = (patch: Partial<DealFilters>) => setFilters((f) => ({ ...f, ...patch }));

  if (live === 0) {
    return (
      <>
        <PageTitle title="Pipeline" description="Every deal by stage." />
        <EmptyState
          icon="kanban"
          title="No deals in the pipeline"
          actions={
            <>
              <Button icon="plus" onClick={() => openQuickAdd()}>
                Add a deal
              </Button>
              <Button variant="secondary" to={CRM_PATHS.inbox} icon="inbox">
                Paste a lead token
              </Button>
            </>
          }
        >
          <p>Deals appear here as columns, one per stage from the site configuration. Convert a lead from the Inbox, or add one by hand.</p>
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageTitle
        title="Pipeline"
        description="Drag a card to another stage, or use its Move to button. Moving to Lost asks why; moving to Won asks you to confirm."
        actions={
          <Button icon="plus" onClick={() => openQuickAdd()}>
            Add deal
          </Button>
        }
      />

      <div role="search" aria-label="Filter deals" className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto] lg:items-end">
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="pipeline-filter" className="mb-1.5 block text-sm font-medium">
            Search deals
          </label>
          <div className="relative">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-icon" />
            <input
              id="pipeline-filter"
              type="search"
              value={filters.query}
              onChange={(e) => set({ query: e.target.value })}
              placeholder="Title, account or contact"
              autoComplete="off"
              className="block min-h-11 w-full rounded-sm border border-rule-strong bg-panel py-2 pl-9 pr-3 text-[0.9375rem] placeholder:text-ink-muted focus:border-accent-ink"
            />
          </div>
        </div>
        <SelectField label="Source" value={filters.source} onChange={(v) => set({ source: v })} options={[{ value: '', label: 'All sources' }, ...crm.sources.map((s) => ({ value: s.id, label: s.label }))]} />
        <SelectField label="Track" value={filters.track} onChange={(v) => set({ track: v })} options={[{ value: '', label: 'All tracks' }, ...content.tracks.map((t) => ({ value: t.id, label: t.label }))]} />
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={filters.onlyStale} onChange={(e) => set({ onlyStale: e.target.checked })} className="size-5 accent-accent" />
          Only stale
        </label>
        <ToggleGroup
          label="Layout"
          value={view}
          onChange={setView}
          options={[
            { value: 'board', label: 'Board', icon: 'kanban' },
            { value: 'list', label: 'List', icon: 'list' },
          ]}
        />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
        <p role="status" aria-live="polite">
          Showing <span className="font-mono tabular-nums text-ink">{rows.length}</span> of <span className="font-mono tabular-nums">{live}</span> {live === 1 ? 'deal' : 'deals'}.
        </p>
        {filtered && (
          <Button variant="ghost" icon="x" onClick={() => setFilters(NO_FILTERS)}>
            Clear filters
          </Button>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState icon="filter" title="No deals match these filters" actions={<Button onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>} />
      ) : view === 'list' ? (
        <DealTable rows={sorted} sort={sort} onSort={(key) => setSort((s) => nextSort(s, key))} onOpen={openDeal} onMove={openMoveMenu} now={now} />
      ) : wide ? (
        <Board columns={columns} now={now} />
      ) : (
        <StageList columns={columns} stageId={mobileStage} onStage={setMobileStage} now={now} />
      )}
    </>
  );
}

// ---- Board (md and up) ----

function Board({ columns, now }: { columns: BoardColumn[]; now: Date }) {
  const { openDeal, openMoveMenu, requestMove } = useCrm();
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const endDrag = useCallback(() => {
    setDragId(null);
    setOver(null);
  }, []);

  const accepts = (e: DragEvent) => dragId !== null || e.dataTransfer.types.includes(DRAG_MIME);

  return (
    <div>
      <p id="board-help" className="sr-only">
        Each card has a Move to button that works with the keyboard. With a mouse you can also drag a card onto another column.
      </p>
      <div role="group" aria-label="Pipeline board" className="scroll-thin -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0" aria-describedby="board-help">
        {columns.map((col) => (
          <section
            key={col.stage.id}
            aria-labelledby={`col-${col.stage.id}`}
            onDragOver={(e) => {
              if (!accepts(e)) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (over !== col.stage.id) setOver(col.stage.id);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver((o) => (o === col.stage.id ? null : o));
            }}
            onDrop={(e) => {
              if (!accepts(e)) return;
              e.preventDefault();
              const id = e.dataTransfer.getData(DRAG_MIME) || dragId;
              endDrag();
              if (id) requestMove(id, col.stage.id);
            }}
            className={cx(
              'flex w-[17rem] shrink-0 snap-start flex-col rounded-lg border bg-panel-alt transition-colors duration-150',
              over === col.stage.id ? 'border-accent bg-accent/5' : 'border-rule',
            )}
          >
            <header className="border-b border-rule px-3 py-2.5">
              <h2 id={`col-${col.stage.id}`} className="flex items-center justify-between gap-2 text-sm font-semibold" title={col.stage.hint}>
                <span className="truncate">{col.stage.label}</span>
                <span className="font-mono text-xs font-medium tabular-nums text-ink-muted">{col.rows.length}</span>
              </h2>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                {formatMoney(col.value, { compact: true })}
                {col.stage.kind === 'open' && <> &middot; {formatMoney(col.weighted, { compact: true })} weighted</>}
              </p>
            </header>
            {col.rows.length === 0 ? (
              <p className="m-2 rounded-sm border border-dashed border-rule-strong px-3 py-6 text-center text-sm text-ink-muted">{dragId ? 'Drop here' : 'No deals'}</p>
            ) : (
              <ul className="flex flex-col gap-2 p-2">
                {col.rows.map((row) => (
                  <DealCard key={row.deal.id} row={row} now={now} dragging={dragId === row.deal.id} onOpen={openDeal} onMove={openMoveMenu} onDragStart={setDragId} onDragEnd={endDrag} />
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

// ---- Single column on small screens ----

function StageList({ columns, stageId, onStage, now }: { columns: BoardColumn[]; stageId: string; onStage: (id: string) => void; now: Date }) {
  const { openDeal, openMoveMenu } = useCrm();
  const col = columns.find((c) => c.stage.id === stageId) ?? columns[0];
  if (!col) return null;
  return (
    <div>
      <SelectField
        label="Stage"
        value={col.stage.id}
        onChange={onStage}
        options={columns.map((c) => ({ value: c.stage.id, label: `${c.stage.label} (${c.rows.length})` }))}
        hint={`${col.stage.hint} ${formatMoney(col.value)}${col.stage.kind === 'open' ? `, ${formatMoney(col.weighted)} weighted` : ''}.`}
      />
      {col.rows.length === 0 ? (
        <p className="mt-3 rounded-sm border border-dashed border-rule-strong px-3 py-8 text-center text-sm text-ink-muted">No deals in {col.stage.label}.</p>
      ) : (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {col.rows.map((row) => (
            <DealCard key={row.deal.id} row={row} now={now} dragging={false} onOpen={openDeal} onMove={openMoveMenu} onDragStart={noop} onDragEnd={noop} />
          ))}
        </ul>
      )}
    </div>
  );
}

const noop = () => undefined;

// ---- Sortable table ----

const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: 'title', label: 'Deal' },
  { key: 'account', label: 'Account' },
  { key: 'stage', label: 'Stage' },
  { key: 'value', label: 'Value', numeric: true },
  { key: 'weighted', label: 'Weighted', numeric: true },
  { key: 'score', label: 'Score' },
  { key: 'touched', label: 'Touched' },
  { key: 'close', label: 'Close' },
];

function DealTable({ rows, sort, onSort, onOpen, onMove, now }: { rows: DealRow[]; sort: Sort; onSort: (key: SortKey) => void; onOpen: (id: string) => void; onMove: (id: string) => void; now: Date }) {
  return (
    <div className="scroll-thin overflow-x-auto rounded-lg border border-rule bg-panel">
      <table className="w-full min-w-[56rem] border-collapse text-sm">
        <caption className="sr-only">Deals, sortable by any column. Activate a column header to sort by it.</caption>
        <thead>
          <tr className="border-b border-rule-strong bg-panel-alt text-left">
            {COLUMNS.map((c) => (
              <th key={c.key} scope="col" aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined} className={cx('p-0 font-medium', c.numeric && 'text-right')}>
                <button
                  type="button"
                  onClick={() => onSort(c.key)}
                  className={cx('spec-label inline-flex min-h-11 w-full items-center gap-1 px-3 hover:text-ink', c.numeric && 'justify-end', sort.key === c.key && 'text-ink')}
                >
                  {c.label}
                  <Icon name={sort.key === c.key ? (sort.dir === 'asc' ? 'arrow-up' : 'arrow-down') : 'arrow-down-up'} className={sort.key === c.key ? undefined : 'opacity-50'} />
                </button>
              </th>
            ))}
            <th scope="col" className="px-3">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.deal.id} className="border-b border-rule last:border-b-0 hover:bg-panel-alt">
              <th scope="row" className="max-w-[18rem] p-0 text-left font-medium">
                <button type="button" onClick={() => onOpen(r.deal.id)} className="min-h-11 w-full px-3 py-2 text-left hover:text-accent-ink">
                  <span className="block truncate">{r.deal.title}</span>
                  {(r.stale || r.overdueTask) && r.stage?.kind === 'open' && (
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      {r.stale && (
                        <Flag tone="warn" icon="hourglass">
                          Idle {r.idleDays} d
                        </Flag>
                      )}
                      {r.overdueTask && (
                        <Flag tone="error" icon="alert">
                          Task overdue
                        </Flag>
                      )}
                    </span>
                  )}
                </button>
              </th>
              <td className="px-3 py-2 text-ink-muted">{r.account}</td>
              <td className="px-3 py-2">
                <StageChip stage={r.stage} />
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMoney(r.deal.value)}</td>
              <td className="px-3 py-2 text-right font-mono tabular-nums text-ink-muted">{formatMoney(r.weighted)}</td>
              <td className="px-3 py-2">
                <BandChip band={r.band} score={r.deal.score} />
              </td>
              <td className="px-3 py-2 font-mono text-xs text-ink-muted">
                <time dateTime={r.deal.touchedAt}>{relativeTime(r.deal.touchedAt, now)}</time>
              </td>
              <td className="px-3 py-2 font-mono text-xs text-ink-muted">{r.deal.expectedClose ? formatDate(r.deal.expectedClose) : '\u2014'}</td>
              <td className="px-1 py-0">
                <IconButton icon="arrow-right" label={`Move ${r.deal.title} to another stage`} onClick={() => onMove(r.deal.id)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-rule px-3 py-2 text-xs text-ink-muted">{plural(rows.length, 'deal')} shown.</p>
    </div>
  );
}
