import { getUserSettings, updateUserSettings, type UserSettings } from '@/api/user-settings';

export type Theme = UserSettings['theme'];

// index.html reads the first one too, to paint the first frame. Its tests keep both rules the same.
const COPY = 'tonalli-theme';
const UNSAVED = 'tonalli-theme-unsaved';

/** What is on the page. The browser has a copy of it, or nothing when it does not let us store. */
let theme: Theme = 'system';
/** Whether the API does not have this theme yet: then it wins over the one of the API. */
let unsaved = false;
/** Counts the choices, so that an answer knows if there was another one after it was asked for. */
let choices = 0;
/** The last save. Each one waits for the one before, so the last choice is the one that stays in the API. */
let lastSave: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

/** Applies the copy of the browser and follows the system while the theme is `system`. Returns the clean-up. */
export function startTheme(): () => void {
  readCopy();
  paint();
  const system = darkSystem();
  system?.addEventListener('change', paint);
  return () => system?.removeEventListener('change', paint);
}

export function currentTheme(): Theme {
  return theme;
}

/** For useSyncExternalStore, with currentTheme. */
export function subscribeTheme(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}

/** Applies the theme at once and saves it. `device` when it could not be saved: it stays only here. Never rejects. */
export function chooseTheme(next: Theme): Promise<'saved' | 'device'> {
  choices++;
  change(next, true);
  return save();
}

/** Brings the theme of the API, or saves the one of this device if it was not saved. It needs a session. Never rejects. */
export async function syncTheme(): Promise<void> {
  if (unsaved) {
    await save();
    return;
  }
  const asked = choices;
  try {
    const settings = await getUserSettings();
    if (asked === choices) change(settings.theme, false);
  } catch {
    // The copy stays.
  }
}

function save(): Promise<'saved' | 'device'> {
  const saving = theme;
  const choice = choices;
  const result = lastSave.then(async () => {
    try {
      await updateUserSettings({ theme: saving });
    } catch {
      return 'device';
    }
    if (choice === choices) {
      unsaved = false;
      writeCopy();
    }
    return 'saved';
  });
  lastSave = result;
  return result;
}

function change(next: Theme, isUnsaved: boolean): void {
  theme = next;
  unsaved = isUnsaved;
  writeCopy();
  paint();
  listeners.forEach((onChange) => onChange());
}

// jsdom does not have matchMedia.
const darkSystem = () => window.matchMedia?.('(prefers-color-scheme: dark)');

function paint(): void {
  const dark = theme === 'dark' || (theme === 'system' && Boolean(darkSystem()?.matches));
  document.documentElement.classList.toggle('dark', dark);
  // The bar of the browser, or the status bar of the installed app. The colors are in index.html.
  const color = document.querySelector<HTMLMetaElement>('meta[name=theme-color]');
  if (color) color.content = (dark ? color.dataset.dark : color.dataset.light) ?? '';
}

function readCopy(): void {
  theme = 'system';
  unsaved = false;
  try {
    // Inside the try: in some private modes even reaching for localStorage throws.
    const copy = localStorage.getItem(COPY);
    if (copy !== 'light' && copy !== 'dark' && copy !== 'system') return;
    theme = copy;
    unsaved = localStorage.getItem(UNSAVED) === '1';
  } catch {
    // Without a copy it follows the system.
  }
}

function writeCopy(): void {
  try {
    localStorage.setItem(COPY, theme);
    if (unsaved) localStorage.setItem(UNSAVED, '1');
    else localStorage.removeItem(UNSAVED);
  } catch {
    // Nothing to copy it to: it lasts until the next load.
  }
}
