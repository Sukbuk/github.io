/** An executable thing the command palette and keyboard shortcuts can trigger. */
export interface Action {
  id: string;
  label: string;
  hint?: string;
  group: string;
  icon?: string;
  keywords?: string[];
  /** e.g. "mod+k", "shift+t". `mod` is Cmd on macOS and Ctrl elsewhere. */
  shortcut?: string;
  run: () => void;
}

export interface ShortcutEvent {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

interface Parsed {
  key: string;
  mod: boolean;
  shift: boolean;
  alt: boolean;
}

export function parseShortcut(shortcut: string): Parsed {
  const parts = shortcut.toLowerCase().split('+').map((p) => p.trim());
  return {
    key: parts[parts.length - 1],
    mod: parts.includes('mod'),
    shift: parts.includes('shift'),
    alt: parts.includes('alt'),
  };
}

export function matchShortcut(e: ShortcutEvent, shortcut: string): boolean {
  const s = parseShortcut(shortcut);
  const mod = e.metaKey || e.ctrlKey;
  return e.key.toLowerCase() === s.key && mod === s.mod && e.shiftKey === s.shift && e.altKey === s.alt;
}

/** Plain-key shortcuts must not fire while someone is typing. */
export function isTypingTarget(target: { tagName?: string; isContentEditable?: boolean } | null): boolean {
  if (!target) return false;
  const tag = (target.tagName ?? '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
}

/** Display form of a shortcut: ["⌘", "K"] on macOS, ["Ctrl", "K"] elsewhere. */
export function shortcutKeys(shortcut: string, isMac: boolean): string[] {
  const s = parseShortcut(shortcut);
  const keys: string[] = [];
  if (s.mod) keys.push(isMac ? '⌘' : 'Ctrl');
  if (s.alt) keys.push(isMac ? '⌥' : 'Alt');
  if (s.shift) keys.push(isMac ? '⇧' : 'Shift');
  keys.push(s.key.length === 1 ? s.key.toUpperCase() : s.key);
  return keys;
}
