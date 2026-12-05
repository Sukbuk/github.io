import type { PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { cx } from '../../lib/cx';
import { Icon } from '../Icon';
import { IconTile } from '../ui/Stat';
import type { Tool } from './tools';

interface ToolCardProps {
  tool: Tool;
  /** "today", "3 days ago" or null when the visitor has not used the tool. */
  lastUsed: string | null;
  className?: string;
}

const follow = (e: PointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
};

export function ToolCard({ tool, lastUsed, className }: ToolCardProps) {
  return (
    <Link
      to={tool.to}
      onPointerMove={follow}
      className={cx(
        'spotlight group relative flex min-h-11 flex-col rounded-lg border border-rule bg-panel p-6 transition-[border-color,box-shadow] duration-300 ease-standard hover:border-rule-strong hover:shadow-halo-hover md:p-7',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <IconTile name={tool.icon} className="size-12" />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {lastUsed && (
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-rule px-2 py-1 text-xs text-ink-muted">
              <span aria-hidden className="dot-live bg-success" />
              Used {lastUsed}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-rule-strong bg-panel-alt px-2 py-1 font-mono text-xs text-ink-muted">
            <Icon name="clock" size={16} />
            {tool.minutes} min
          </span>
        </div>
      </div>

      <h2 className="mt-6 text-2xl">{tool.title}</h2>
      <p className="mt-2 text-ink-muted">{tool.pitch}</p>

      <p className="mt-6 border-t border-rule pt-4 text-sm">
        <span className="spec-label block">You get</span>
        <span className="mt-1 block text-ink">{tool.outcome}</span>
      </p>

      <span className="mt-5 inline-flex items-center gap-2 font-medium text-accent-ink">
        Open
        <Icon name="arrow-right" size={16} className="transition-transform duration-200 ease-standard group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
      </span>
    </Link>
  );
}
