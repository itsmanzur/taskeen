export interface ShortcutPrefs {
  enabled: boolean;
  /** accelerator that adds one to the selected item's counter even when the app is in the background */
  count: string;
  /** accelerator that shows / hides the window */
  toggle: string;
}

export const DEFAULT_SHORTCUTS: ShortcutPrefs = { enabled: false, count: 'CommandOrControl+Alt+Space', toggle: 'CommandOrControl+Alt+T' };

export const COUNT_CHOICES: { value: string; label: string }[] = [
  { value: 'CommandOrControl+Alt+Space', label: 'Ctrl + Alt + Space' },
  { value: 'CommandOrControl+Alt+J', label: 'Ctrl + Alt + J' },
  { value: 'CommandOrControl+Alt+K', label: 'Ctrl + Alt + K' },
  { value: 'F9', label: 'F9' },
];
export const TOGGLE_CHOICES: { value: string; label: string }[] = [
  { value: 'CommandOrControl+Alt+T', label: 'Ctrl + Alt + T' },
  { value: 'CommandOrControl+Alt+H', label: 'Ctrl + Alt + H' },
  { value: 'F10', label: 'F10' },
];

/** Only accept accelerators we offer, so stored junk can never reach the OS registration call. */
export function sanitizeShortcuts(v: unknown): ShortcutPrefs {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<ShortcutPrefs>;
  const pick = (val: unknown, list: { value: string }[], d: string) => (list.some((c) => c.value === val) ? (val as string) : d);
  let count = pick(o.count, COUNT_CHOICES, DEFAULT_SHORTCUTS.count);
  const toggle = pick(o.toggle, TOGGLE_CHOICES, DEFAULT_SHORTCUTS.toggle);
  if (count === toggle) count = DEFAULT_SHORTCUTS.count;
  return { enabled: o.enabled === true, count, toggle };
}
