import { NavLink } from 'react-router-dom';
import { content } from '../content';
import { cx } from '../lib/cx';
import { features } from '../engine/react/instances';
import { Icon, isIconName } from './Icon';

/** Fixed bottom navigation for phones, driven by `engine.nav.mobileBar`. Thumb-reachable, safe-area aware. */
export default function MobileBar() {
  const links = content.engine.nav.mobileBar.filter((l) => !l.feature || features[l.feature]);
  if (links.length === 0) return null;
  return (
    <nav aria-label="Quick links" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-panel shadow-bar md:hidden print:hidden">
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${links.length}, minmax(0, 1fr))` }}>
        {links.map((l) => (
          <li key={l.to}>
            <NavLink
              to={l.to}
              className={({ isActive }) =>
                cx(
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs no-underline transition-colors duration-300 ease-standard',
                  isActive ? 'font-semibold text-accent-ink' : 'text-ink-muted hover:text-ink',
                )
              }
            >
              <Icon name={isIconName(l.icon) ? l.icon : 'arrow-right'} size={24} />
              {l.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
