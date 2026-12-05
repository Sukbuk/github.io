import type { StorageLike } from './storage';

export interface Codec<T> {
  encode(value: T): string;
  /** Returns null for missing, corrupt or incompatible data; the store then uses `initial`. */
  decode(text: string | null): T | null;
}

export interface Store<T> {
  get(): T;
  set(next: T): void;
  update(fn: (current: T) => T): void;
  subscribe(listener: () => void): () => void;
  /** Re-read persisted data, e.g. after another tab wrote it. */
  reload(): void;
  readonly key: string;
}

/** Versioned JSON envelope, the default codec. A version bump discards stale data instead of misreading it. */
export function jsonCodec<T>(version: number, guard?: (raw: unknown) => raw is T): Codec<T> {
  return {
    encode: (value) => JSON.stringify({ v: version, d: value }),
    decode: (text) => {
      if (!text) return null;
      try {
        const parsed = JSON.parse(text) as { v?: number; d?: unknown };
        if (parsed?.v !== version) return null;
        if (guard && !guard(parsed.d)) return null;
        return parsed.d as T;
      } catch {
        return null;
      }
    },
  };
}

export interface StoreOptions<T> {
  key: string;
  storage: StorageLike;
  initial: () => T;
  codec: Codec<T>;
}

/**
 * A tiny persisted store. `get` returns a stable reference until the value changes, which is
 * what React's useSyncExternalStore needs. Writes are synchronous and failure-tolerant.
 */
export function createStore<T>({ key, storage, initial, codec }: StoreOptions<T>): Store<T> {
  const listeners = new Set<() => void>();
  const read = () => codec.decode(storage.getItem(key)) ?? initial();
  let value = read();

  const notify = () => listeners.forEach((l) => l());

  return {
    key,
    get: () => value,
    set(next) {
      if (Object.is(next, value)) return;
      value = next;
      try {
        storage.setItem(key, codec.encode(next));
      } catch {
        /* persistence is best-effort; in-memory state still updates */
      }
      notify();
    },
    update(fn) {
      this.set(fn(value));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    reload() {
      value = read();
      notify();
    },
  };
}
