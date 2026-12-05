import { useDeferredValue, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { cx } from '../../lib/cx';
import { search } from '../../engine/crm';
import { CRM_PATHS, plural, searchTarget } from '../../engine/crm/ui';
import { isTypingTarget } from '../../engine/runtime/actions';
import { Icon, type IconName } from '../Icon';
import { useCrm } from './context';
import { useWindowKey } from './hooks';

const KIND_ICON: Record<'deal' | 'account' | 'contact', IconName> = { deal: 'briefcase', account: 'building', contact: 'user' };
const KIND_LABEL: Record<'deal' | 'account' | 'contact', string> = { deal: 'Deal', account: 'Account', contact: 'Contact' };

export function GlobalSearch({ className }: { className?: string }) {
  const { state, openDeal } = useCrm();
  const navigate = useNavigate();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const deferred = useDeferredValue(query);
  const results = useMemo(() => (deferred.trim() === '' ? [] : search(state, deferred, 8)), [state, deferred]);
  const showList = open && query.trim() !== '';

  // "/" focuses the box from anywhere in the console, unless a dialog is open or someone is typing.
  useWindowKey((e) => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target as HTMLElement | null)) return;
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault();
    e.stopPropagation();
    input.current?.focus();
    input.current?.select();
  });

  const reset = () => {
    setQuery('');
    setOpen(false);
    setActive(0);
  };

  const choose = (index: number) => {
    const hit = results[index];
    if (!hit) return;
    const target = searchTarget(hit, state);
    reset();
    input.current?.blur();
    if (!target) return;
    if (target.kind === 'deal') openDeal(target.id);
    else navigate(`${CRM_PATHS.accounts}?account=${encodeURIComponent(target.id)}`);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (results.length === 0) return;
      e.preventDefault();
      setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + step + results.length) % results.length);
    } else if (e.key === 'Enter') {
      if (showList && results.length > 0) {
        e.preventDefault();
        choose(Math.min(active, results.length - 1));
      }
    } else if (e.key === 'Escape') {
      if (query !== '' || open) {
        e.preventDefault();
        e.stopPropagation();
        reset();
      } else {
        input.current?.blur();
      }
    }
  };

  const optionId = (i: number) => `${id}-opt-${i}`;
  const status =
    query.trim() === '' ? '' : deferred !== query ? 'Searching' : results.length === 0 ? 'No matches' : `${plural(results.length, 'match', 'matches')}. Use the arrow keys, then Enter.`;

  return (
    <div
      ref={root}
      className={cx('relative', className)}
      onBlur={(e) => {
        if (!root.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <label htmlFor={`${id}-input`} className="sr-only">
        Search deals, accounts and contacts
      </label>
      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-icon" />
        <input
          ref={input}
          id={`${id}-input`}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={showList && results.length > 0 ? optionId(Math.min(active, results.length - 1)) : undefined}
          autoComplete="off"
          spellCheck={false}
          value={query}
          placeholder="Search deals and accounts"
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="block min-h-11 w-full rounded-sm border border-rule-strong bg-panel py-2 pl-9 pr-10 text-sm text-ink placeholder:text-ink-muted focus:border-accent-ink [&::-webkit-search-cancel-button]:hidden"
        />
        <kbd aria-hidden className="kbd pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 sm:inline-flex">
          /
        </kbd>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>

      {showList && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label="Search results"
          className="absolute inset-x-0 top-full z-50 mt-1 max-h-80 overflow-auto rounded-sm border border-rule-strong bg-panel shadow-pop scroll-thin"
        >
          {results.length === 0 && deferred === query && <li className="px-3 py-3 text-sm text-ink-muted">Nothing matches &ldquo;{query.trim()}&rdquo;.</li>}
          {results.map((r, i) => (
            <li
              key={`${r.kind}-${r.id}`}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(i)}
              onMouseMove={() => i !== active && setActive(i)}
              className={cx('flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2', i === active && 'bg-panel-alt')}
            >
              <Icon name={KIND_ICON[r.kind]} className="shrink-0 text-icon" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{r.title}</span>
                <span className="block truncate text-xs text-ink-muted">{r.subtitle}</span>
              </span>
              <span className="spec-label shrink-0">{KIND_LABEL[r.kind]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
