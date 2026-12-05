import { Link, useLocation } from 'react-router-dom';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { SpecList, SpecRow } from '../components/SpecRow';
import { PageHero } from '../components/ui/PageHero';
import { content } from '../content';
import { features } from '../engine/react/instances';
import { openPalette } from '../engine/react/palette';

export default function NotFound() {
  const { pathname } = useLocation();
  const destinations = content.engine.nav.primary.filter((item) => !item.feature || features[item.feature as keyof typeof features]);

  return (
    <PageHero
      eyebrow="Error 404"
      title="Page not found"
      lede="That address does not match anything here. It may have moved, or never existed. Search, or pick a destination below."
      actions={
        <>
          <Button to="/" size="lg" iconRight="arrow-right">Back to home</Button>
          {features.palette && (
            <Button variant="secondary" size="lg" icon="search" onClick={openPalette}>Search the site</Button>
          )}
        </>
      }
      aside={
        <Panel className="p-0">
          <SpecList className="px-5">
            <SpecRow label="Status" stacked>404 / Not found</SpecRow>
            <SpecRow label="Requested" stacked>
              <span className="break-all font-mono text-sm">{pathname}</span>
            </SpecRow>
            <SpecRow label="Try" stacked>
              <ul className="flex flex-wrap gap-x-4 gap-y-1">
                {destinations.map((d) => (
                  <li key={d.to}>
                    <Link className="font-semibold text-accent-ink underline-offset-2 hover:underline" to={d.to}>{d.label}</Link>
                  </li>
                ))}
              </ul>
            </SpecRow>
          </SpecList>
        </Panel>
      }
    />
  );
}
