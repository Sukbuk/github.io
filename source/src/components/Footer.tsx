import { Link } from 'react-router-dom';
import { content } from '../content';
import { Button } from './Button';
import { Icon } from './Icon';

const { site } = content;
const YEAR = new Date().getFullYear();
const NAV = [
  { label: 'Home', to: '/' },
  { label: 'Resume', to: '/resume' },
  ...content.publishedPractices.map((p) => ({ label: p.label, to: `/${p.id}` })),
  { label: 'Portfolio', to: '/portfolio' },
  { label: 'Contact', to: '/contact' },
];
const tel = site.phone.replace(/[^\d+]/g, '');
const linkClass = 'inline-flex min-h-8 items-center gap-2 rounded-sm text-ink-muted no-underline transition-colors duration-300 ease-standard hover:text-ink';

export default function Footer() {
  return (
    <footer className="border-t border-rule bg-panel print:hidden">
      <div className="container-base py-12">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            <p className="flex items-center gap-2.5 font-semibold text-ink">
              <span aria-hidden className="size-2.5 rounded-xs bg-accent" />
              {site.name}
            </p>
            <p className="mt-3 text-sm text-ink-muted">{site.title}. {site.tagline}</p>
          </div>

          <nav aria-label="Footer">
            <h2 className="spec-label">Navigate</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {NAV.map((n) => (
                <li key={n.to}>
                  <Link to={n.to} className={linkClass}>{n.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="spec-label">Contact</h2>
            <ul className="mt-3 space-y-1 text-sm">
              <li><a href={`mailto:${site.email}`} className={linkClass}><Icon name="mail" />Email</a></li>
              <li><a href={`tel:${tel}`} className={linkClass}><Icon name="phone" />{site.phone}</a></li>
              <li>
                <a href={site.social.linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  <Icon name="linkedin" />LinkedIn<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
              <li><span className={`${linkClass} cursor-default hover:text-ink-muted`}><Icon name="map-pin" />{site.location}</span></li>
            </ul>
          </div>

          <div>
            <h2 className="spec-label">Next step</h2>
            <p className="mt-3 text-sm text-ink-muted">Have a project in mind? Let's scope it.</p>
            <Button to="/contact" size="sm" iconRight="arrow-right" className="mt-4">Get in touch</Button>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-rule pt-6 text-sm text-ink-muted sm:flex-row sm:justify-between">
          <p>&copy; {YEAR} {site.name}. All rights reserved.</p>
          <p className="font-mono text-xs">REV. {YEAR} · {site.location}</p>
        </div>
      </div>
    </footer>
  );
}
