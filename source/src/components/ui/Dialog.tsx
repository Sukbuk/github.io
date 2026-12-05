import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { Icon } from '../Icon';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Hide the visible title when the content supplies its own heading (the palette does). */
  hideTitle?: boolean;
  /** `right` renders a full-height drawer. */
  placement?: 'center' | 'right';
  className?: string;
  children: ReactNode;
}

/**
 * Modal built on the native <dialog>, so focus trapping, Escape, inertness of the page behind it and
 * focus return to the trigger come from the browser. Clicking the backdrop closes it.
 */
export function Dialog({ open, onClose, title, hideTitle = false, placement = 'center', className, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = prev;
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cx(
        'dialog',
        placement === 'right' && 'm-0 ml-auto h-dvh max-h-none w-[min(100vw,34rem)] rounded-none border-y-0 border-r-0',
        className,
      )}
    >
      {open && (
        <div className="flex min-h-full flex-col">
          {!hideTitle && (
            <header className="flex items-center justify-between gap-4 border-b border-rule px-5 py-3">
              <h2 className="text-lg">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="inline-flex size-9 items-center justify-center rounded-sm text-ink hover:bg-panel-alt"
              >
                <Icon name="x" size={24} />
              </button>
            </header>
          )}
          {children}
        </div>
      )}
    </dialog>
  );
}
