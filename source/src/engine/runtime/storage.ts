/** Minimal key/value storage the engine depends on, so tests and non-browser hosts can swap it. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function memoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

/**
 * localStorage when it works. Private modes, blocked cookies and quota errors fall back to memory,
 * so the site keeps working for the session instead of throwing.
 */
export function browserStorage(kind: 'local' | 'session' = 'local'): StorageLike {
  const fallback = memoryStorage();
  let backing: Storage | null = null;
  try {
    backing = kind === 'local' ? window.localStorage : window.sessionStorage;
    const probe = '__probe__';
    backing.setItem(probe, '1');
    backing.removeItem(probe);
  } catch {
    backing = null;
  }
  if (!backing) return fallback;
  const store = backing;
  return {
    getItem: (k) => {
      try {
        return store.getItem(k);
      } catch {
        return fallback.getItem(k);
      }
    },
    setItem: (k, v) => {
      try {
        store.setItem(k, v);
      } catch {
        fallback.setItem(k, v);
      }
    },
    removeItem: (k) => {
      try {
        store.removeItem(k);
      } catch {
        fallback.removeItem(k);
      }
    },
  };
}
