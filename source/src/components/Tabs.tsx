import { useRef, type KeyboardEvent } from 'react';
import { cx } from '../lib/cx';

export interface TabItem {
  id: string;
  label: string;
}

interface TabsProps {
  tabs: TabItem[];
  value: string;
  onChange: (id: string) => void;
  /** Accessible name for the tab list. */
  label: string;
  idPrefix?: string;
  className?: string;
}

export function Tabs({ tabs, value, onChange, label, idPrefix = 'tabs', className }: TabsProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = tabs.length - 1;
    const next =
      e.key === 'ArrowRight' ? (i === last ? 0 : i + 1)
      : e.key === 'ArrowLeft' ? (i === 0 ? last : i - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    onChange(tabs[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div role="tablist" aria-label={label} className={cx('flex gap-6 border-b border-rule', className)}>
      {tabs.map((t, i) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${t.id}`}
            aria-selected={active}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cx(
              'group relative min-h-11 text-sm transition-colors duration-300 ease-standard',
              active ? 'font-bold text-ink' : 'text-ink-muted hover:text-ink',
            )}
          >
            {/* Zero-height bold ghost reserves the bold width so activating a tab never reflows. */}
            <span
              data-label={t.label}
              className="block before:invisible before:block before:h-0 before:overflow-hidden before:font-bold before:content-[attr(data-label)]"
            >
              {t.label}
            </span>
            <span
              aria-hidden
              className={cx(
                'absolute inset-x-0 bottom-0 block transition-[height] duration-300 ease-standard',
                active ? 'h-0.5 bg-accent' : 'h-0 bg-rule-strong group-hover:h-0.5',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
