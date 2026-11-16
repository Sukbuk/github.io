import { useCallback, useSyncExternalStore } from 'react';

/**
 * Theme store. The DOM class on <html> is the source of truth; index.html sets it before first
 * paint (explicit choice, else OS preference). An explicit toggle persists to localStorage and
 * stops following the OS.
 */
const STORAGE_KEY = 'theme';
const CANVAS = { light: '#f5f5f5', dark: '#0b0f14' } as const;

const listeners = new Set<() => void>();

function readStored(): 'light' | 'dark' | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function apply(dark: boolean) {
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  // Keep the browser chrome colour in step with the active theme, including user overrides.
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((m) => m.setAttribute('content', dark ? CANVAS.dark : CANVAS.light));
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!readStored()) apply(e.matches);
  });
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const getSnapshot = () => document.documentElement.classList.contains('dark');
const getServerSnapshot = () => true;

export const useTheme = () => {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggleTheme = useCallback(() => {
    const next = !getSnapshot();
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'dark' : 'light');
    } catch {
      /* storage unavailable: theme still applies for this session */
    }
    apply(next);
  }, []);

  return { isDark, toggleTheme };
};
