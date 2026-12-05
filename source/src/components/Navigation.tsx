import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { content } from '../content';
import { useTheme } from '../hooks/useTheme';
import { cx } from '../lib/cx';
import { features } from '../engine/react/instances';
import { openPalette } from '../engine/react/palette';
import { Button } from './Button';
import { Icon, isIconName } from './Icon';

const { nav } = content.engine;
const PRIMARY = nav.primary.filter((item) => !item.feature || features[item.feature]);
const CTA = !nav.cta.to || (nav.cta.to === '/quote' && !features.quote) ? { label: nav.secondaryCta.label, to: nav.secondaryCta.to } : nav.cta;
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

const iconButton =
  'inline-flex size-11 items-center justify-center rounded-sm text-ink transition-[background-color,box-shadow] duration-300 ease-standard hover:bg-panel-alt hover:shadow-halo-hover active:shadow-halo-press';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cx(
    'group relative flex h-full items-center rounded-sm text-sm no-underline transition-colors duration-300 ease-standard',
    isActive ? 'font-bold text-ink' : 'text-ink-muted hover:text-ink',
  );

function Underline({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        'absolute inset-x-0 bottom-0 block transition-[height] duration-300 ease-standard',
        active ? 'h-0.5 bg-accent' : 'h-0 bg-rule-strong group-hover:h-0.5',
      )}
    />
  );
}

/** Zero-height bold ghost: reserves bold width so the active link never shifts its neighbours. */
const Label = ({ text }: { text: string }) => (
  <span data-label={text} className="block before:invisible before:block before:h-0 before:overflow-hidden before:font-bold before:content-[attr(data-label)]">
    {text}
  </span>
);

/** The Services entry: a link to the catalogue plus a flyout of the tracks, so a visitor can jump straight to one. */
function TracksMenu({ item }: { item: (typeof PRIMARY)[number] }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const wrapRef = useRef<HTMLLIElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const active = pathname === item.to || pathname.startsWith(`${item.to}/`);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointer = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [open]);

  return (
    <li
      ref={wrapRef}
      className="relative h-full"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <div className="flex h-full items-center">
        <NavLink to={item.to} end className={() => linkClass({ isActive: active })}>
          <Label text={item.label} />
          <Underline active={active} />
        </NavLink>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="tracks-menu"
          aria-label="Services menu"
          className="ml-0.5 inline-flex size-8 items-center justify-center rounded-sm text-ink-muted hover:text-ink"
        >
          <Icon name="chevron-down" className={cx('transition-transform duration-300 ease-standard', open && 'rotate-180')} />
        </button>
      </div>
      <div
        id="tracks-menu"
        hidden={!open}
        className="absolute left-0 top-full w-[28rem] border border-rule bg-panel p-2 shadow-pop"
      >
        <ul>
          {content.tracks.map((t) => (
            <li key={t.id}>
              <Link to={`/services/${t.id}`} className="flex items-start gap-3 rounded-sm p-3 no-underline hover:bg-panel-alt">
                <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-sm border border-rule text-accent-ink">
                  <Icon name={isIconName(t.icon) ? t.icon : 'layers'} />
                </span>
                <span>
                  <span className="block font-semibold text-ink">{t.label}</span>
                  <span className="block text-sm text-ink-muted">{t.tagline}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link to={item.to} className="mt-1 flex items-center justify-between rounded-sm border-t border-rule px-3 pb-2 pt-3 text-sm font-semibold text-accent-ink no-underline">
          All services and packages <Icon name="arrow-right" />
        </Link>
      </div>
    </li>
  );
}

export default function Navigation() {
  const [open, setOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);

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
      <div className="container-base flex h-14 items-center justify-between gap-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5 rounded-sm font-semibold tracking-tight text-ink no-underline">
          <span aria-hidden className="size-2.5 rounded-xs bg-accent" />
          {content.site.name}
        </Link>

        <nav aria-label="Primary" className="hidden h-full lg:block">
          <ul className="flex h-full items-center gap-6 xl:gap-8">
            {PRIMARY.map((item) =>
              item.from === 'tracks' ? (
                <TracksMenu key={item.to} item={item} />
              ) : (
                <li key={item.to} className="h-full">
                  <NavLink to={item.to} className={linkClass}>
                    {({ isActive }) => (
                      <>
                        <Label text={item.label} />
                        <Underline active={isActive} />
                      </>
                    )}
                  </NavLink>
                </li>
              ),
            )}
          </ul>
        </nav>

        <div className="flex items-center gap-1">
          {features.palette && (
            <>
              <button
                type="button"
                onClick={openPalette}
                aria-label="Search the site"
                className="hidden h-9 items-center gap-2 rounded-sm border border-rule-strong px-3 text-sm text-ink-muted transition-[border-color,box-shadow] duration-300 ease-standard hover:border-accent-ink hover:text-ink hover:shadow-halo-hover xl:inline-flex"
              >
                <Icon name="search" />
                Search
                <kbd className="kbd">{IS_MAC ? '⌘K' : 'Ctrl K'}</kbd>
              </button>
              <button type="button" onClick={openPalette} aria-label="Search the site" className={cx(iconButton, 'xl:hidden')}>
                <Icon name="search" size={24} />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            className={iconButton}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            <Icon name={isDark ? 'sun' : 'moon'} size={24} />
          </button>
          <div className="ml-2 hidden md:block">
            <Button to={CTA.to} size="sm">
              {CTA.label}
            </Button>
          </div>
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setOpen((o) => !o)}
            className={cx(iconButton, 'lg:hidden')}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            <Icon name={open ? 'x' : 'menu'} size={24} />
          </button>
        </div>
      </div>

      <nav id="mobile-nav" aria-label="Primary mobile" hidden={!open} className="scroll-thin max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-rule bg-panel lg:hidden">
        <ul className="container-base py-2">
          {PRIMARY.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.from === 'tracks'}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-11 items-center border-l-2 pl-3 no-underline',
                    isActive ? 'border-accent font-semibold text-ink' : 'border-transparent text-ink-muted hover:text-ink',
                  )
                }
              >
                {item.label}
              </NavLink>
              {item.from === 'tracks' && (
                <ul className="mb-1 ml-3 border-l border-rule">
                  {content.tracks.map((t) => (
                    <li key={t.id}>
                      <NavLink
                        to={`/services/${t.id}`}
                        className={({ isActive }) =>
                          cx('flex min-h-10 items-center pl-4 text-sm no-underline', isActive ? 'font-semibold text-ink' : 'text-ink-muted hover:text-ink')
                        }
                      >
                        {t.label}
                        <span className="ml-2 text-ink-muted">{t.tagline}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        <div className="container-base flex flex-wrap gap-3 border-t border-rule py-4">
          <Button to={CTA.to} size="sm">{CTA.label}</Button>
          {features.booking && (
            <Button to={nav.secondaryCta.to} variant="secondary" size="sm" icon="calendar">
              {nav.secondaryCta.label}
            </Button>
          )}
        </div>
      </nav>
    </header>
  );
}
