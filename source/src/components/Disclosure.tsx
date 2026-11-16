import { useId, useState, type ReactNode } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { cx } from '../lib/cx';
import { Icon } from './Icon';

interface DisclosureProps {
  title: string;
  /** Short secondary text beside the chevron, e.g. a count. */
  meta?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** Accessible accordion item: a heading containing a button that controls its panel. Stack inside a divided <Panel>. */
export function Disclosure({ title, meta, defaultOpen = false, children }: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen);
  const uid = useId();
  const panelId = `${uid}-panel`;

  return (
    <div>
      <h3 className="text-base">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-3 text-left transition-colors duration-300 ease-standard hover:bg-panel-alt"
        >
          <span className="text-lg font-semibold text-ink">{title}</span>
          <span className="flex shrink-0 items-center gap-3">
            {meta && <span className="spec-label">{meta}</span>}
            <Icon name="chevron-down" size={24} className={cx('text-icon transition-transform duration-300 ease-standard', open && 'rotate-180')} />
          </span>
        </button>
      </h3>
      <div id={panelId}>
        <AnimatePresence initial={false}>
          {open && (
            <m.div
              key="body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
              className="overflow-hidden"
            >
              <div className="px-5 pb-5 pt-1">{children}</div>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
