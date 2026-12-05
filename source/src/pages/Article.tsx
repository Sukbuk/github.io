import { useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { content } from '../content';
import type { Article as ArticleData } from '../content/schema';
import { adjacentArticles, articleHeadings, readingTimeLabel, relatedArticles } from '../engine/learn/ui';
import { formatDate } from '../engine/pricing';
import { features } from '../engine/react/instances';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Icon } from '../components/Icon';
import { Panel } from '../components/Panel';
import { ArticleBody } from '../components/insights/ArticleBody';
import { ArticleCard } from '../components/insights/ArticleCard';
import { ReadingProgress } from '../components/insights/ReadingProgress';
import { TableOfContents } from '../components/insights/TableOfContents';
import { CopyButton } from '../components/ui/CopyButton';
import { CtaBand } from '../components/ui/CtaBand';
import { PageHero } from '../components/ui/PageHero';
import NotFound from './NotFound';

export default function Article() {
  const { slug } = useParams();
  const article = slug ? content.articleById(slug) : undefined;
  if (!article) return <NotFound />;
  return <ArticleView key={article.id} article={article} />;
}

function ArticleView({ article }: { article: ArticleData }) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const headings = articleHeadings(article);
  const related = relatedArticles(content.insights, article, 3);
  const { newer, older } = adjacentArticles(content.insights, article.id);
  const track = article.track ? content.trackById(article.track) : undefined;

  return (
    <>
      <ReadingProgress target={bodyRef} />
      <PageHero eyebrow={track ? `Insights / ${track.label}` : 'Insights'} title={article.title} lede={article.summary} compact />

      <div className="container-base py-10 md:py-14">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-16">
          <article ref={bodyRef} className="min-w-0 max-w-3xl">
            <div className="mb-8 flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-rule pb-6">
              <Link
                to="/insights"
                className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent-ink"
              >
                <Icon name="arrow-left" size={16} />
                All insights
              </Link>
              <p className="flex flex-wrap items-center gap-x-3 font-mono text-sm text-ink-muted">
                <time dateTime={article.date}>{formatDate(article.date)}</time>
                <span aria-hidden>/</span>
                <span>{readingTimeLabel(article.readingMinutes)}</span>
              </p>
              <ul className="flex flex-wrap gap-2" aria-label="Tags">
                {article.tags.map((tag) => (
                  <li key={tag}>
                    <Link to={`/insights?tag=${encodeURIComponent(tag)}`} className="inline-flex min-h-11 items-center">
                      <Chip variant="muted">{tag}</Chip>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="sm:ml-auto">
                <CopyButton text={() => window.location.href} size="md" label="Copy link" done="Link to this article copied" />
              </div>
            </div>

            <ArticleBody article={article} />
          </article>

          <TableOfContents headings={headings} />
        </div>

        <aside aria-labelledby="track-cta-heading" className="mt-14 max-w-3xl">
          <Panel tone="alt" className="md:p-8">
            <p className="spec-label">{track ? 'Related service' : 'Next step'}</p>
            <h2 id="track-cta-heading" className="mt-2 text-2xl">
              {track ? `${track.label}: ${track.tagline}` : 'Want help applying this?'}
            </h2>
            <p className="mt-3 max-w-prose text-ink-muted">
              {track ? track.summary : 'See what the work involves, what it costs and how long it takes, without a sales call.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button to={track ? `/services/${track.id}` : '/services'} iconRight="arrow-right">
                {track ? `See ${track.label}` : 'See the services'}
              </Button>
              {features.quote && (
                <Button to="/quote" variant="secondary" icon="receipt">
                  Price a project
                </Button>
              )}
            </div>
          </Panel>
        </aside>

        {(newer || older) && (
          <nav aria-label="More articles" className="mt-10 grid max-w-3xl gap-4 sm:grid-cols-2">
            {newer ? <AdjacentLink article={newer} direction="newer" /> : <span aria-hidden className="hidden sm:block" />}
            {older && <AdjacentLink article={older} direction="older" />}
          </nav>
        )}

        {related.length > 0 && (
          <section aria-labelledby="related-heading" className="mt-16">
            <h2 id="related-heading" className="text-2xl">
              Related reading
            </h2>
            <ul className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {related.map((a) => (
                <li key={a.id}>
                  <ArticleCard article={a} className="h-full" />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <CtaBand />
    </>
  );
}

function AdjacentLink({ article, direction }: { article: ArticleData; direction: 'newer' | 'older' }) {
  const newer = direction === 'newer';
  return (
    <Link
      to={`/insights/${article.id}`}
      className={`group flex min-h-11 flex-col rounded-lg border border-rule bg-panel p-5 transition-[border-color,box-shadow] duration-300 ease-standard hover:border-rule-strong hover:shadow-halo-hover ${newer ? '' : 'sm:text-right'}`}
    >
      <span className={`spec-label inline-flex items-center gap-2 ${newer ? '' : 'sm:justify-end'}`}>
        {newer && <Icon name="arrow-left" size={16} />}
        {newer ? 'Newer' : 'Older'}
        {!newer && <Icon name="arrow-right" size={16} />}
      </span>
      <span className="mt-2 font-semibold">{article.title}</span>
    </Link>
  );
}
