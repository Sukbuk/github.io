import { useSyncExternalStore } from 'react';

/** Open/closed state of the command palette, shared by the header trigger, footer and keyboard shortcuts. */
let open = false;
const listeners = new Set<() => void>();

const set = (next: boolean) => {
  if (open === next) return;
  open = next;
  listeners.forEach((l) => l());
};

export const openPalette = () => set(true);
export const closePalette = () => set(false);
export const togglePalette = () => set(!open);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const usePaletteOpen = () =>
  useSyncExternalStore(subscribe, () => open, () => false);
