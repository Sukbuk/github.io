import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { cx } from '../../lib/cx';
import { historyStore, redoCrm, undoCrm } from '../../engine/react/crmStore';
import { useStore } from '../../engine/react/useStore';
import { isTypingTarget } from '../../engine/runtime/actions';
import { CRM_PATHS, navCounts, plural, type NavCounts } from '../../engine/crm/ui';
import { Button } from '../Button';
import { Icon, type IconName } from '../Icon';
import { IconButton } from './bits';
import { DemoBanner } from './DemoBanner';
import { GlobalSearch } from './GlobalSearch';
import { useCrm } from './context';
import { useWindowKey } from './hooks';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  badge?: { key: keyof NavCounts; unit: string; tone: 'accent' | 'warn' | 'error' };
}

const NAV: readonly NavItem[] = [
  { to: CRM_PATHS.dashboard, label: 'Dashboard', icon: 'dashboard', end: true },
  { to: CRM_PATHS.pipeline, label: 'Pipeline', icon: 'kanban', badge: { key: 'stale', unit: 'stale deal', tone: 'warn' } },
  { to: CRM_PATHS.inbox, label: 'Inbox', icon: 'inbox', badge: { key: 'inbox', unit: 'new lead', tone: 'accent' } },
  { to: CRM_PATHS.tasks, label: 'Tasks', icon: 'clipboard-list', badge: { key: 'overdue', unit: 'overdue task', tone: 'error' } },
  { to: CRM_PATHS.accounts, label: 'Accounts', icon: 'building' },
  { to: CRM_PATHS.settings, label: 'Settings', icon: 'settings' },
];

const BADGE_TONE = {
  accent: 'bg-accent text-on-accent',
  warn: 'bg-warn/20 text-warn-ink',
  error: 'bg-error/15 text-error-ink',
} as const;

function Count({ item, counts }: { item: NavItem; counts: NavCounts }) {
  if (!item.badge) return null;
  const n = counts[item.badge.key];
  if (n === 0) return null;
  return (
    <>
      <span aria-hidden className={cx('ml-auto inline-flex min-w-5 items-center justify-center rounded-xs px-1 font-mono text-xs font-semibold leading-5 tabular-nums', BADGE_TONE[item.badge.tone])}>
        {n}
      </span>
      <span className="sr-only">, {plural(n, item.badge.unit)}</span>
    </>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { state, crm, now, openQuickAdd } = useCrm();
  const { canUndo, canRedo } = useStore(historyStore);
  const counts = useMemo(() => navCounts(state, crm, now), [state, crm, now]);

  // Ctrl/Cmd+Z undoes and Shift+Ctrl/Cmd+Z or Ctrl+Y redoes, except while typing (the field keeps its own undo) or in a dialog.
  useWindowKey((e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || isTypingTarget(e.target as HTMLElement | null)) return;
    if (document.querySelector('dialog[open]')) return;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) {
      if (!canUndo) return;
      e.preventDefault();
      undoCrm();
    } else if ((key === 'z' && e.shiftKey) || key === 'y') {
      if (!canRedo) return;
      e.preventDefault();
      redoCrm();
    }
  });

  return (
    <div className="pb-16">
      <header className="border-b border-rule bg-panel lg:sticky lg:top-14 lg:z-30">
        <div className="container-wide flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-3 lg:flex-none">
            <span className="spec-label">CRM console</span>
            {state.demo ? (
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-warn-ink px-1.5 py-0.5 font-mono text-xs font-medium text-warn-ink">Demo</span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-success-ink px-1.5 py-0.5 font-mono text-xs font-medium text-success-ink">
                <span aria-hidden className="dot-live" />
                Live
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 lg:order-last">
            <IconButton icon="undo" label="Undo" title="Undo (Ctrl+Z)" onClick={undoCrm} disabled={!canUndo} />
            <IconButton icon="undo" flip label="Redo" title="Redo (Ctrl+Shift+Z)" onClick={redoCrm} disabled={!canRedo} />
            <Button icon="plus" className="ml-1" onClick={() => openQuickAdd()}>
              Add deal
            </Button>
          </div>

          <GlobalSearch className="order-last w-full lg:order-none lg:max-w-xl lg:flex-1" />
        </div>
      </header>

      <TabBar counts={counts} demo={state.demo} />

      <div className="container-wide grid gap-6 pt-5 lg:grid-cols-[13.5rem_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-32 space-y-6">
            <nav aria-label="Console sections">
              <ul className="space-y-1">
                {NAV.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        cx(
                          'flex min-h-11 items-center gap-2.5 rounded-sm border-l-2 px-3 text-sm no-underline transition-colors duration-150',
                          isActive ? 'border-accent bg-panel-alt font-semibold text-ink' : 'border-transparent text-ink-muted hover:bg-panel-alt hover:text-ink',
                        )
                      }
                    >
                      <Icon name={item.icon} />
                      <span>{item.label}</span>
                      <Count item={item} counts={counts} />
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
            <dl className="space-y-2 border-t border-rule pt-4 text-xs text-ink-muted">
              <div className="flex items-center justify-between gap-2">
                <dt>Search</dt>
                <dd>
                  <kbd className="kbd">/</kbd>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt>Undo</dt>
                <dd>
                  <kbd className="kbd">Ctrl</kbd> <kbd className="kbd">Z</kbd>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt>Redo</dt>
                <dd>
                  <kbd className="kbd">Ctrl</kbd> <kbd className="kbd">Shift</kbd> <kbd className="kbd">Z</kbd>
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        <div className="min-w-0 space-y-5">
          <DemoBanner />
          {children}
        </div>
      </div>
    </div>
  );
}

function TabBar({ counts, demo }: { counts: NavCounts; demo: boolean }) {
  const { pathname } = useLocation();
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const current = list.current?.querySelector<HTMLElement>('[aria-current="page"]');
    current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [pathname]);

  return (
    <nav aria-label="Console sections" className="sticky top-14 z-30 border-b border-rule bg-panel lg:hidden">
      <div className="mx-auto flex w-full max-w-[88rem] items-center gap-2 sm:px-6">
        <ul ref={list} className="scroll-thin flex min-w-0 flex-1 gap-1 overflow-x-auto px-4 sm:px-0">
          {NAV.map((item) => (
            <li key={item.to} className="shrink-0">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-12 items-center gap-2 border-b-2 px-3 text-sm no-underline',
                    isActive ? 'border-accent font-semibold text-ink' : 'border-transparent text-ink-muted hover:text-ink',
                  )
                }
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
                <Count item={item} counts={counts} />
              </NavLink>
            </li>
          ))}
        </ul>
        {demo && <span className="mr-4 shrink-0 rounded-sm border border-warn-ink px-1.5 py-0.5 font-mono text-xs font-medium text-warn-ink sm:mr-0">Demo</span>}
      </div>
    </nav>
  );
}
