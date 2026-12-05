import { useMemo, useState } from 'react';
import { groupTasks, plural } from '../../engine/crm/ui';
import type { Task } from '../../engine/crm';
import { Button } from '../../components/Button';
import { Card, EmptyState, PageTitle } from '../../components/crm/bits';
import { TaskAddForm, TaskRow } from '../../components/crm/TaskParts';
import { useCrm } from '../../components/crm/context';

const DONE_PREVIEW = 8;

export default function Tasks() {
  const { state, now, openDeal } = useCrm();
  const groups = useMemo(() => groupTasks(state, now), [state, now]);
  const [allDone, setAllDone] = useState(false);

  const titles = useMemo(() => new Map(state.deals.map((d) => [d.id, d.title])), [state.deals]);
  const deals = useMemo(() => state.deals.filter((d) => !d.archived).map((d) => ({ id: d.id, title: d.title })), [state.deals]);

  const openCount = groups.overdue.length + groups.today.length + groups.upcoming.length;
  const everything = openCount + groups.done.length;
  const done = allDone ? groups.done : groups.done.slice(0, DONE_PREVIEW);

  const section = (title: string, subtitle: string, tasks: readonly Task[], tone?: 'error') =>
    tasks.length === 0 ? null : (
      <Card
        key={title}
        title={`${title} (${tasks.length})`}
        subtitle={subtitle}
        className={tone === 'error' ? 'border-error-ink' : undefined}
        bodyClassName="py-1"
      >
        <ul>
          {tasks.map((t) => (
            <TaskRow key={t.id} task={t} now={now} dealTitle={t.dealId ? titles.get(t.dealId) : undefined} onOpenDeal={openDeal} />
          ))}
        </ul>
      </Card>
    );

  return (
    <>
      <PageTitle title="Tasks" description="Follow-ups from every deal in one list. Tasks on archived deals are hidden." />

      <Card title="Add a task" className="mb-4">
        <TaskAddForm deals={deals} />
      </Card>

      <p role="status" aria-live="polite" className="mb-3 text-sm text-ink-muted">
        {openCount === 0 ? 'Nothing open.' : `${plural(openCount, 'open task')}`}
        {groups.overdue.length > 0 && <span className="font-medium text-error-ink">, {groups.overdue.length} overdue</span>}
        {openCount > 0 ? '.' : ''}
      </p>

      {everything === 0 ? (
        <EmptyState icon="clipboard-list" title="No tasks yet">
          <p>Add a follow-up above, or open a deal and add one there. Converting a lead from the Inbox creates a reply task automatically.</p>
        </EmptyState>
      ) : (
        <div className="space-y-4">
          {section('Overdue', 'Past their due date.', groups.overdue, 'error')}
          {section('Today', 'Due today.', groups.today)}
          {section('Upcoming', 'Due after today.', groups.upcoming)}
          {openCount === 0 && (
            <p className="rounded-sm border border-rule bg-panel-alt px-3 py-3 text-sm text-ink-muted">All caught up. Completed tasks are listed below.</p>
          )}
          {groups.done.length > 0 && (
            <Card title={`Done (${groups.done.length})`} subtitle="Most recent first." bodyClassName="py-1">
              <ul>
                {done.map((t) => (
                  <TaskRow key={t.id} task={t} now={now} dealTitle={t.dealId ? titles.get(t.dealId) : undefined} onOpenDeal={openDeal} />
                ))}
              </ul>
              {groups.done.length > DONE_PREVIEW && (
                <Button variant="ghost" className="mt-2" onClick={() => setAllDone((v) => !v)} aria-expanded={allDone}>
                  {allDone ? 'Show fewer' : `Show all ${groups.done.length}`}
                </Button>
              )}
            </Card>
          )}
        </div>
      )}
    </>
  );
}
