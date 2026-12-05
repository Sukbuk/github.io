import { Link } from 'react-router-dom';
import { content } from '../content';
import { features } from '../engine/react/instances';
import { openPalette } from '../engine/react/palette';
import { Button } from './Button';
import { CapacityBadge } from './CapacityBadge';
import { Icon } from './Icon';
import { SkinSwitcher } from './SkinSwitcher';

const { site, engine } = content;
const YEAR = new Date().getFullYear();
const tel = site.phone.replace(/[^\d+]/g, '');
const linkClass = 'inline-flex min-h-8 items-center gap-2 rounded-sm text-ink-muted no-underline transition-colors duration-300 ease-standard hover:text-ink';

const GROUPS = engine.nav.footer
  .map((g) => ({ ...g, links: g.links.filter((l) => !l.feature || features[l.feature]) }))
  .filter((g) => g.links.length > 0);

export default function Footer() {
  return (
    <footer className="border-t border-rule bg-panel print:hidden">
      <div className="container-base py-12">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div className="space-y-4">
            <p className="flex items-center gap-2.5 font-semibold text-ink">
              <span aria-hidden className="size-2.5 rounded-xs bg-accent" />
              {site.name}
            </p>
            <p className="text-sm text-ink-muted">{site.title}. {site.tagline}</p>
            <CapacityBadge />
            <div className="flex flex-wrap gap-3">
              <Button to={engine.nav.cta.to} size="sm" iconRight="arrow-right">{engine.nav.cta.label}</Button>
              {features.palette && (
                <Button variant="secondary" size="sm" icon="search" onClick={openPalette}>Search</Button>
              )}
            </div>
          </div>

          {GROUPS.map((g) => (
            <nav key={g.title} aria-label={g.title}>
              <h2 className="spec-label">{g.title}</h2>
              <ul className="mt-3 space-y-1 text-sm">
                {g.links.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className={linkClass}>{l.label}</Link>
                    {l.hint && <span className="block text-xs text-ink-muted">{l.hint}</span>}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 grid gap-8 border-t border-rule pt-8 md:grid-cols-[1fr_auto] md:items-end">
          <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <li><a href={`mailto:${site.email}`} className={linkClass}><Icon name="mail" />Email</a></li>
            <li><a href={`tel:${tel}`} className={linkClass}><Icon name="phone" />{site.phone}</a></li>
            <li>
              <a href={site.social.linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}>
                <Icon name="linkedin" />LinkedIn<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
            <li><span className={`${linkClass} cursor-default hover:text-ink-muted`}><Icon name="map-pin" />{site.location}</span></li>
          </ul>
          <SkinSwitcher className="md:w-80" />
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-rule pt-6 text-sm text-ink-muted sm:flex-row sm:justify-between">
          <p>&copy; {YEAR} {site.name}. All rights reserved.</p>
          <p className="font-mono text-xs">REV. {YEAR} · {site.location}</p>
        </div>
      </div>
    </footer>
  );
}
