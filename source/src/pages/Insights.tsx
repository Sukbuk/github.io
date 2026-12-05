import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { content } from '../content';
import { allTags, filterArticles } from '../engine/learn/ui';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Panel } from '../components/Panel';
import { ArticleCard } from '../components/insights/ArticleCard';
import { CtaBand } from '../components/ui/CtaBand';
import { PageHero } from '../components/ui/PageHero';
import { cx } from '../lib/cx';

export default function Insights() {
  const articles = content.insights;
  const [params, setParams] = useSearchParams();
  const tags = useMemo(() => allTags(articles), [articles]);

  const tagParam = params.get('tag');
  const tag = tagParam && tags.some((t) => t.tag === tagParam) ? tagParam : null;
  const query = params.get('q') ?? '';
  const filtered = Boolean(tag || query.trim());

  const results = useMemo(() => filterArticles(articles, { tag, query }), [articles, tag, query]);
  const featured = filtered ? undefined : results[0];
  const grid = filtered ? results : results.slice(1);

  const update = (changes: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );

  return (
    <>
      <PageHero
        eyebrow="Insights"
        title="Short, practical writing"
        lede="Notes on pricing, process, automation and adoption, written to help you make a decision rather than to fill a feed."
        compact
      />

      <div className="container-base py-10 md:py-14">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_1fr] lg:items-end">
          <div>
            <label htmlFor="insights-search" className="spec-label mb-2 block">
              Search articles
            </label>
            <div className="relative">
              <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                id="insights-search"
                type="search"
                value={query}
                onChange={(e) => update({ q: e.target.value || null })}
                placeholder="Title, topic or tag"
                autoComplete="off"
                className="block min-h-11 w-full rounded-sm border border-rule-strong bg-panel py-2 pl-10 pr-3 text-[0.9375rem] text-ink placeholder:text-ink-muted focus:border-accent-ink"
              />
            </div>
          </div>

          <fieldset>
            <legend className="spec-label mb-2">Topic</legend>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={tag === null}
                onClick={() => update({ tag: null })}
                className={chipClass(tag === null)}
              >
                All
                <span className="ml-2 font-mono text-xs opacity-80">{articles.length}</span>
              </button>
              {tags.map((t) => (
                <button
                  key={t.tag}
                  type="button"
                  aria-pressed={tag === t.tag}
                  onClick={() => update({ tag: tag === t.tag ? null : t.tag })}
                  className={chipClass(tag === t.tag)}
                >
                  {t.tag}
                  <span className="ml-2 font-mono text-xs opacity-80">{t.count}</span>
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <p role="status" aria-live="polite" className="mt-5 font-mono text-sm text-ink-muted">
          {filtered ? (
            <>
              <span className="text-ink">{results.length}</span> of {articles.length} articles
            </>
          ) : (
            <>{articles.length} articles, newest first</>
          )}
        </p>

        {results.length === 0 ? (
          <Panel className="mt-8 text-center">
            <h2 className="text-xl">No articles match</h2>
            <p className="mt-2 text-ink-muted">Try a different word, or clear the filters to see everything.</p>
            <Button variant="secondary" icon="reset" className="mt-5" onClick={() => update({ tag: null, q: null })}>
              Clear filters
            </Button>
          </Panel>
        ) : (
          <div className="mt-8 space-y-6">
            {featured && <ArticleCard article={featured} featured />}
            {grid.length > 0 && (
              <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {grid.map((article) => (
                  <li key={article.id}>
                    <ArticleCard article={article} className="h-full" />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <CtaBand />
    </>
  );
}

const chipClass = (pressed: boolean) =>
  cx(
    'inline-flex min-h-11 items-center rounded-sm border px-3 text-sm font-medium transition-colors duration-200 ease-standard',
    pressed ? 'border-accent bg-accent text-on-accent' : 'border-rule-strong bg-panel text-ink hover:bg-panel-alt',
  );
