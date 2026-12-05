export interface SkinTarget {
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
}

/** A stored id that no longer exists (a preset was removed from the manifest) falls back to the default. */
export function resolveSkin(stored: string | null, presets: readonly { id: string }[], fallback: string): string {
  return stored && presets.some((p) => p.id === stored) ? stored : fallback;
}

/** The default skin is the base token set, so it carries no attribute at all. */
export function applySkin(root: SkinTarget, id: string, fallback: string): void {
  if (id === fallback) root.removeAttribute('data-skin');
  else root.setAttribute('data-skin', id);
}
