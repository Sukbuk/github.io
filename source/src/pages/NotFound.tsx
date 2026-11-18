import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { SpecList, SpecRow } from '../components/SpecRow';

export default function NotFound() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="bg-blueprint absolute inset-0 [mask-image:linear-gradient(to_bottom,black_35%,transparent)]" />
      <div className="container-base relative py-20 md:py-28">
        <p className="spec-label mb-3">Error 404</p>
        <h1>Page not found</h1>
        <p className="mt-4 max-w-xl text-lg text-ink-muted">
          That address doesn't match anything on this site. It may have moved, or never existed.
        </p>

        <Panel className="mt-10 max-w-md p-0">
          <SpecList className="px-5">
            <SpecRow label="Status" stacked>404 · Not found</SpecRow>
            <SpecRow label="Requested" stacked>
              <span className="break-all font-mono text-sm">{window.location.pathname}</span>
            </SpecRow>
          </SpecList>
        </Panel>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button to="/" size="lg" iconRight="arrow-right">Back to home</Button>
          <Button to="/portfolio" variant="secondary" size="lg">View work</Button>
        </div>
      </div>
    </section>
  );
}
