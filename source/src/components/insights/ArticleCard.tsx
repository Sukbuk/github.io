import { Link } from 'react-router-dom';
import { content } from '../../content';
import type { Article } from '../../content/schema';
import { readingTimeLabel } from '../../engine/learn/ui';
import { formatDate } from '../../engine/pricing';
import { cx } from '../../lib/cx';
import { Chip } from '../Chip';
import { Icon } from '../Icon';

interface ArticleCardProps {
  article: Article;
  featured?: boolean;
  className?: string;
}

export function ArticleCard({ article, featured = false, className }: ArticleCardProps) {
  const track = article.track ? content.trackById(article.track) : undefined;

  return (
    <Link
      to={`/insights/${article.id}`}
      className={cx(
        'group relative flex flex-col rounded-lg border border-rule bg-panel transition-[border-color,box-shadow] duration-300 ease-standard hover:border-rule-strong hover:shadow-halo-hover',
        featured ? 'p-6 md:p-8' : 'p-6',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-ink-muted">
        {featured && <span className="rounded-sm bg-accent px-2 py-0.5 font-semibold text-on-accent">Latest</span>}
        <time dateTime={article.date}>{formatDate(article.date)}</time>
        <span aria-hidden>/</span>
        <span>{readingTimeLabel(article.readingMinutes)}</span>
        {track && (
          <>
            <span aria-hidden>/</span>
            <span>{track.label}</span>
          </>
        )}
      </div>

      <h3 className={cx('mt-4 text-balance', featured ? 'text-3xl md:text-4xl' : 'text-xl')}>{article.title}</h3>
      <p className={cx('mt-3 text-ink-muted', featured && 'max-w-2xl text-lg')}>{article.summary}</p>

      <div className="mt-6 flex flex-1 flex-wrap items-end justify-between gap-3">
        <ul className="flex flex-wrap gap-2" aria-label="Tags">
          {article.tags.map((tag) => (
            <li key={tag}>
              <Chip variant="muted">{tag}</Chip>
            </li>
          ))}
        </ul>
        <span className="inline-flex items-center gap-2 font-medium text-accent-ink">
          Read
          <Icon
            name="arrow-right"
            size={16}
            className="transition-transform duration-200 ease-standard group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
          />
        </span>
      </div>
    </Link>
  );
}
