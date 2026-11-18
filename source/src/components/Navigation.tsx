import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { content } from '../content';
import { useTheme } from '../hooks/useTheme';
import { cx } from '../lib/cx';
import { Icon } from './Icon';

// A practice gets a nav entry only once it is published, so draft work stays invisible.
const PRACTICE_LINKS = content.publishedPractices.map((p) => ({ label: p.label, to: `/${p.id}` }));

const NAV = [
  { label: 'Home', to: '/' },
  ...PRACTICE_LINKS,
  { label: 'Portfolio', to: '/portfolio' },
  { label: 'Resume', to: '/resume' },
  { label: 'Contact', to: '/contact' },
];

const iconButton =
  'inline-flex size-11 items-center justify-center rounded-sm text-ink transition-[background-color,box-shadow] duration-300 ease-standard hover:bg-panel-alt hover:shadow-halo-hover active:shadow-halo-press';

export default function Navigation() {
  const [open, setOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  // Disclosure behaviour: Escape closes and returns focus to the trigger; so does a click outside.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const onPointer = (e: MouseEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [open]);

  return (
    <header ref={headerRef} className="sticky top-0 z-40 bg-panel shadow-bar print:hidden">
      <div className="container-base flex h-14 items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 rounded-sm font-semibold tracking-tight text-ink no-underline">
          <span aria-hidden className="size-2.5 rounded-xs bg-accent" />
          Suko Sulaimon
        </Link>

        <nav aria-label="Primary" className="hidden h-full md:block">
          <ul className="flex h-full items-center gap-8">
            {NAV.map((item) => (
              <li key={item.to} className="h-full">
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cx(
                      'group relative flex h-full items-center rounded-sm text-sm no-underline transition-colors duration-300 ease-standard',
                      isActive ? 'font-bold text-ink' : 'text-ink-muted hover:text-ink',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {/* Zero-height bold ghost: reserves bold width so the active link never shifts its neighbours. */}
                      <span
                        data-label={item.label}
                        className="block before:invisible before:block before:h-0 before:overflow-hidden before:font-bold before:content-[attr(data-label)]"
                      >
                        {item.label}
                      </span>
                      <span
                        aria-hidden
                        className={cx(
                          'absolute inset-x-0 bottom-0 block transition-[height] duration-300 ease-standard',
                          isActive ? 'h-0.5 bg-accent' : 'h-0 bg-rule-strong group-hover:h-0.5',
                        )}
                      />
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            className={iconButton}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            <Icon name={isDark ? 'sun' : 'moon'} size={24} />
          </button>
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setOpen((o) => !o)}
            className={cx(iconButton, 'md:hidden')}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            <Icon name={open ? 'x' : 'menu'} size={24} />
          </button>
        </div>
      </div>

      <nav id="mobile-nav" aria-label="Primary mobile" hidden={!open} className="border-t border-rule bg-panel md:hidden">
        <ul className="container-base py-2">
          {NAV.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-11 items-center border-l-2 pl-3 no-underline',
                    isActive ? 'border-accent font-semibold text-ink' : 'border-transparent text-ink-muted hover:text-ink',
                  )
                }
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
