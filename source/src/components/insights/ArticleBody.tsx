import type { Article, ArticleBlock } from '../../content/schema';
import { articleHeadings } from '../../engine/learn/ui';

function Block({ block, headingId }: { block: ArticleBlock; headingId?: string }) {
  switch (block.type) {
    case 'p':
      return <p className="text-lg leading-8 text-ink">{block.text}</p>;
    case 'h2':
      return (
        <h2 id={headingId} tabIndex={-1} className="scroll-mt-24 pt-6 text-2xl outline-none md:text-3xl">
          {block.text}
        </h2>
      );
    case 'ul':
      return (
        <ul role="list" className="space-y-3">
          {block.items.map((item) => (
            <li key={item} className="flex gap-3 text-lg leading-8 text-ink">
              <span aria-hidden className="mt-3 size-2 shrink-0 rounded-xs bg-accent" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      );
    case 'callout':
      return (
        <aside role="note" className="rounded-lg border border-rule border-l-4 border-l-accent bg-panel-alt p-5 md:p-6">
          <p className="font-semibold text-accent-ink">{block.title}</p>
          <p className="mt-2 leading-7 text-ink">{block.text}</p>
        </aside>
      );
    default: {
      const unreachable: never = block;
      return unreachable;
    }
  }
}

/** Renders every content block in order; h2 blocks get the same ids the table of contents links to. */
export function ArticleBody({ article }: { article: Article }) {
  const ids = new Map(articleHeadings(article).map((h) => [h.block, h.id]));
  return (
    <div className="space-y-6">
      {article.body.map((block, i) => (
        <Block key={i} block={block} headingId={ids.get(i)} />
      ))}
    </div>
  );
}
