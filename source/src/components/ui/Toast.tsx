import { useSyncExternalStore } from 'react';
import { cx } from '../../lib/cx';
import { Icon } from '../Icon';

type Tone = 'neutral' | 'success' | 'error';

interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
  action?: { label: string; run: () => void };
}

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function dismissToast(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

/** Show a brief message. Pass `action` for undo-style affordances; it stays 8s instead of 4s. */
export function toast(message: string, opts: { tone?: Tone; action?: ToastItem['action'] } = {}) {
  const id = nextId++;
  items = [...items.slice(-2), { id, message, tone: opts.tone ?? 'neutral', action: opts.action }];
  emit();
  setTimeout(() => dismissToast(id), opts.action ? 8000 : 4000);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const snapshot = () => items;

/** Mount once. The polite live region lets screen readers hear confirmations without stealing focus. */
export function Toaster() {
  const list = useSyncExternalStore(subscribe, snapshot, snapshot);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6 print:hidden"
    >
      {list.map((t) => (
        <div
          key={t.id}
          className={cx(
            'pointer-events-auto flex max-w-md animate-rise items-center gap-3 rounded-sm border bg-panel px-4 py-2.5 text-sm shadow-pop',
            t.tone === 'error' ? 'border-error-ink' : t.tone === 'success' ? 'border-success-ink' : 'border-rule-strong',
          )}
        >
          <Icon
            name={t.tone === 'error' ? 'warning' : t.tone === 'success' ? 'circle-check' : 'info'}
            className={t.tone === 'error' ? 'text-error-ink' : t.tone === 'success' ? 'text-success-ink' : 'text-icon'}
          />
          <span>{t.message}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action?.run();
                dismissToast(t.id);
              }}
              className="rounded-sm px-2 py-1 font-semibold text-accent-ink hover:bg-panel-alt"
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
