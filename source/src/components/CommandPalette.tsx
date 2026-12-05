import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { content } from '../content';
import { cx } from '../lib/cx';
import { useTheme } from '../hooks/useTheme';
import { features, setSkin } from '../engine/react/instances';
import { closePalette, openPalette, togglePalette, usePaletteOpen } from '../engine/react/palette';
import { DEFAULT_PALETTE_IDS, buildSearchIndex } from '../engine/react/searchIndex';
import { isTypingTarget, matchShortcut } from '../engine/runtime/actions';
import { searchItems, type SearchItem } from '../engine/runtime/search';
import { Dialog } from './ui/Dialog';
import { Icon, isIconName } from './Icon';

const KIND_LABEL: Record<SearchItem['kind'], string> = {
  page: 'Page',
  tool: 'Tool',
  service: 'Service',
  package: 'Package',
  project: 'Project',
  article: 'Article',
  radar: 'Radar',
  faq: 'FAQ',
  action: 'Action',
};

/** Search and shortcuts over everything the manifests expose. Opens with Ctrl/Cmd+K or "/". */
export default function CommandPalette() {
  const open = usePaletteOpen();
  const navigate = useNavigate();
  const { toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const index = useMemo(() => buildSearchIndex(features), []);
  const results = useMemo(() => {
    if (!query.trim()) return DEFAULT_PALETTE_IDS.map((id) => index.find((i) => i.id === id)).filter((i): i is SearchItem => Boolean(i));
    return searchItems(index, query, 10);
  }, [index, query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (matchShortcut(e, 'mod+k')) {
        e.preventDefault();
        togglePalette();
      } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isTypingTarget(e.target as HTMLElement)) {
        e.preventDefault();
        openPalette();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
    }
  }, [open]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, results]);

  const run = (item: SearchItem) => {
    closePalette();
    if (item.to) {
      navigate(item.to);
      return;
    }
    if (item.action === 'theme') toggleTheme();
    else if (item.action === 'email') window.location.href = `mailto:${content.site.email}`;
    else if (item.action?.startsWith('skin:')) setSkin(item.action.slice(5));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (results.length ? (a + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (results.length ? (a - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = results[active];
      if (item) run(item);
    }
  };

  return (
    <Dialog open={open} onClose={closePalette} title="Search and commands" hideTitle className="top-[10vh] m-auto mt-[10vh] w-[min(100vw-2rem,40rem)] self-start">
      <div onKeyDown={onKeyDown}>
        <div className="flex items-center gap-3 border-b border-rule px-4">
          <Icon name="search" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
            aria-label="Search pages, services, packages and actions"
            placeholder="Search pages, services, packages, actions"
            className="h-14 w-full bg-transparent text-base text-ink outline-none placeholder:text-ink-muted"
          />
          <kbd className="kbd hidden sm:inline-flex">Esc</kbd>
        </div>
        <ul id="palette-list" role="listbox" ref={listRef} aria-label={query ? 'Results' : 'Suggestions'} className="scroll-thin max-h-[min(24rem,60vh)] overflow-y-auto p-2">
          {results.length === 0 && (
            <li role="presentation" className="px-3 py-8 text-center text-sm text-ink-muted">
              Nothing matches "{query}". Try "quote", "revit" or "pricing".
            </li>
          )}
          {results.map((item, i) => (
            <li
              key={item.id}
              id={`palette-${item.id}`}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => i !== active && setActive(i)}
              onClick={() => run(item)}
              className={cx('flex cursor-pointer items-center gap-3 rounded-sm px-3 py-2.5', i === active ? 'bg-panel-alt shadow-halo-hover' : '')}
            >
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm border border-rule text-accent-ink">
                <Icon name={isIconName(item.icon) ? item.icon : 'arrow-right'} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{item.title}</span>
                {item.subtitle && <span className="block truncate text-sm text-ink-muted">{item.subtitle}</span>}
              </span>
              <span className="spec-label shrink-0">{KIND_LABEL[item.kind]}</span>
            </li>
          ))}
        </ul>
        <p className="flex items-center justify-between gap-4 border-t border-rule px-4 py-2 text-xs text-ink-muted">
          <span>
            <kbd className="kbd">↑</kbd> <kbd className="kbd">↓</kbd> to move, <kbd className="kbd">Enter</kbd> to open
          </span>
          <span className="hidden sm:inline">Press <kbd className="kbd">/</kbd> anywhere to search</span>
        </p>
      </div>
    </Dialog>
  );
}
