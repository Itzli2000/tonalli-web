import indexHtml from '../../index.html?raw';
import { mockFetch } from '@/test/mock-fetch';
import { chooseTheme, currentTheme, startTheme, subscribeTheme, syncTheme, type Theme } from './theme';

const COPY = 'tonalli-theme';
const UNSAVED = 'tonalli-theme-unsaved';

const settings = (theme: Theme) => ({ sleepGoalMin: 420, stepsGoal: 10000, weightLimitKg: null, theme, alertWeeks: 3 });
const saved = (theme: Theme) => ({ status: 200, body: settings(theme) });
const isDark = () => document.documentElement.classList.contains('dark');
const page = new DOMParser().parseFromString(indexHtml, 'text/html');
const themeColor = () => document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!;

/** The device's preference. `change` answers as a real one does: only to who is still listening. */
function mockSystem(dark: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches: dark,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal('matchMedia', (media: string) =>
    media === '(prefers-color-scheme: dark)' ? query : { ...query, matches: false },
  );
  return {
    change(next: boolean) {
      query.matches = next;
      listeners.forEach((listener) => listener());
    },
  };
}

/** A fetch whose answers the test gives when it wants, one per call. */
function mockSlowFetch() {
  const calls: { method: string; body: unknown; answer: (res: Response) => void }[] = [];
  vi.stubGlobal('fetch', (_: string, init?: RequestInit) =>
    new Promise<Response>((answer) => {
      calls.push({ method: init?.method ?? 'GET', body: init?.body && JSON.parse(String(init.body)), answer });
    }),
  );
  return calls;
}
const ok = (theme: Theme) => new Response(JSON.stringify(settings(theme)), { status: 200 });

let stop = () => {};
/** Opens the app with this copy in the browser. */
function open(copy?: string, unsaved = false) {
  if (copy !== undefined) localStorage.setItem(COPY, copy);
  if (unsaved) localStorage.setItem(UNSAVED, '1');
  stop = startTheme();
}

function blockStorage() {
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('The operation is insecure.', 'SecurityError');
  });
}

beforeEach(() => {
  localStorage.clear();
  mockSystem(false);
  document.head.append(page.querySelector('meta[name=theme-color]')!.cloneNode());
});
afterEach(() => {
  stop();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.className = '';
  themeColor().remove();
});

describe('startTheme', () => {
  it('without a copy, adds the dark class when the system prefers dark', () => {
    mockSystem(true);
    open();
    expect(currentTheme()).toBe('system');
    expect(isDark()).toBe(true);
  });

  it('in system it follows a change of the device, until it is stopped', () => {
    const system = mockSystem(false);
    open('system');
    expect(isDark()).toBe(false);
    system.change(true);
    expect(isDark()).toBe(true);
    stop();
    system.change(false);
    expect(isDark()).toBe(true);
  });

  it.each([
    ['dark', true],
    ['light', false],
  ])('in %s it does not follow a change of the device', (copy, dark) => {
    const system = mockSystem(dark);
    open(copy);
    system.change(!dark);
    expect(isDark()).toBe(dark);
  });

  it('an unknown value in the copy is system', () => {
    mockSystem(true);
    open('sepia');
    expect(currentTheme()).toBe('system');
    expect(isDark()).toBe(true);
  });
});

describe('the color of the browser bar', () => {
  it('follows the theme of the app, not the one of the system', async () => {
    const { light, dark } = themeColor().dataset;
    const system = mockSystem(true);
    mockFetch(saved('light'), saved('system'));
    open();
    expect(themeColor().content).toBe(dark);
    await chooseTheme('light');
    expect(themeColor().content).toBe(light);
    await chooseTheme('system');
    expect(themeColor().content).toBe(dark);
    system.change(false);
    expect(themeColor().content).toBe(light);
  });
});

describe('chooseTheme', () => {
  it('choosing applies the class at once, before the API answers', async () => {
    const calls = mockSlowFetch();
    open();
    const onChange = vi.fn();
    const unsubscribe = subscribeTheme(onChange);
    const result = chooseTheme('dark');
    expect(isDark()).toBe(true);
    expect(currentTheme()).toBe('dark');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(COPY)).toBe('dark');
    // A reload before the answer must not undo the choice.
    expect(localStorage.getItem(UNSAVED)).toBe('1');

    await vi.waitFor(() => expect(calls).toHaveLength(1));
    calls[0].answer(ok('dark'));
    expect(await result).toBe('saved');
    expect(localStorage.getItem(UNSAVED)).toBeNull();

    unsubscribe();
    mockFetch(saved('light'));
    await chooseTheme('light');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('sends only the theme', async () => {
    const fetchMock = mockFetch(saved('dark'));
    open();
    await chooseTheme('dark');
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/settings',
      expect.objectContaining({ method: 'PUT', body: '{"theme":"dark"}' }),
    );
  });

  it.each([
    ['a server error', { status: 500, body: { error: 'INTERNAL', message: '' } }],
    ['a network failure', new TypeError('Failed to fetch')],
    ['an expired session', { status: 401, body: { error: 'UNAUTHENTICATED', message: '' } }],
  ])('a failed save keeps the theme and marks it: %s', async (_, answer) => {
    mockFetch(answer);
    open();
    expect(await chooseTheme('dark')).toBe('device');
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(COPY)).toBe('dark');
    expect(localStorage.getItem(UNSAVED)).toBe('1');
  });

  it('when two choices are quick, the last one is the one saved', async () => {
    const calls = mockSlowFetch();
    open();
    const first = chooseTheme('dark');
    const second = chooseTheme('light');
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve));
    expect(calls.map((call) => call.body)).toEqual([{ theme: 'dark' }]);

    calls[0].answer(ok('dark'));
    await first;
    // The first is saved, but the theme on the screen is not yet.
    expect(localStorage.getItem(UNSAVED)).toBe('1');
    await vi.waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1].body).toEqual({ theme: 'light' });
    calls[1].answer(ok('light'));
    expect(await second).toBe('saved');
    expect(localStorage.getItem(COPY)).toBe('light');
    expect(localStorage.getItem(UNSAVED)).toBeNull();
    expect(isDark()).toBe(false);
  });

  it('a choice is saved although the one before failed', async () => {
    mockFetch(new TypeError('Failed to fetch'), saved('light'));
    open();
    const first = chooseTheme('dark');
    const second = chooseTheme('light');
    expect(await first).toBe('device');
    expect(await second).toBe('saved');
    expect(localStorage.getItem(UNSAVED)).toBeNull();
  });
});

describe('syncTheme', () => {
  it('on sync the API wins', async () => {
    mockFetch(saved('dark'));
    open('light');
    const onChange = vi.fn();
    const unsubscribe = subscribeTheme(onChange);
    await syncTheme();
    unsubscribe();
    expect(isDark()).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(COPY)).toBe('dark');
    expect(localStorage.getItem(UNSAVED)).toBeNull();
  });

  it('an unsaved copy wins over the API and is saved again', async () => {
    const fetchMock = vi.fn(async (_: string, init?: RequestInit) => ok(init?.method === 'PUT' ? 'dark' : 'system'));
    vi.stubGlobal('fetch', fetchMock);
    open('dark', true);
    await syncTheme();
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(COPY)).toBe('dark');
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT')).toHaveLength(1);
    expect(localStorage.getItem(UNSAVED)).toBeNull();
  });

  it('an unsaved copy that fails again stays, with its mark', async () => {
    mockFetch(new TypeError('Failed to fetch'));
    open('dark', true);
    await syncTheme();
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(UNSAVED)).toBe('1');
  });

  it('an answer that arrives after a choice does not undo it', async () => {
    const calls = mockSlowFetch();
    open('light');
    const sync = syncTheme();
    const choice = chooseTheme('dark');
    await vi.waitFor(() => expect(calls).toHaveLength(2));
    const [read, save] = calls;
    save.answer(ok('dark'));
    expect(await choice).toBe('saved');
    read.answer(ok('light'));
    await sync;
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(COPY)).toBe('dark');
  });

  it.each([
    ['a server error', { status: 500, body: { error: 'INTERNAL', message: '' } }],
    ['a network failure', new TypeError('Failed to fetch')],
    ['an expired session', { status: 401, body: { error: 'UNAUTHENTICATED', message: '' } }],
  ])('a failed read keeps the copy: %s', async (_, answer) => {
    mockFetch(answer);
    open('dark');
    await syncTheme();
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(COPY)).toBe('dark');
    expect(localStorage.getItem(UNSAVED)).toBeNull();
  });
});

describe('without localStorage', () => {
  it('nothing throws, and the choice works on the page', async () => {
    blockStorage();
    mockSystem(true);
    mockFetch(saved('light'), new TypeError('Failed to fetch'), saved('dark'));
    open();
    expect(isDark()).toBe(true);
    await syncTheme();
    expect(isDark()).toBe(false);
    expect(await chooseTheme('dark')).toBe('device');
    expect(isDark()).toBe(true);
    // The page remembers by itself that it is not saved.
    await syncTheme();
    expect(currentTheme()).toBe('dark');
  });
});

describe('the script of index.html', () => {
  const { head } = page;
  const script = head.querySelector('script:not([src])');

  /** The class that the script leaves, before the app starts. */
  function firstFrame() {
    document.documentElement.className = '';
    new Function(script!.textContent)();
    return isDark();
  }

  it('comes before any style', () => {
    expect(script).not.toBeNull();
    const styles = [...head.querySelectorAll('style, link[rel=stylesheet]')];
    expect(styles.filter((style) => style.compareDocumentPosition(script!) & Node.DOCUMENT_POSITION_FOLLOWING)).toEqual([]);
  });

  const cases = ['light', 'dark', 'system', 'sepia', undefined].flatMap((copy) =>
    [true, false].map((dark) => ({ copy, dark, expected: copy === 'dark' || (copy !== 'light' && dark) })),
  );
  it.each(cases)('with the copy $copy and a dark system $dark, leaves the class of startTheme', ({ copy, dark, expected }) => {
    mockSystem(dark);
    if (copy !== undefined) localStorage.setItem(COPY, copy);
    const painted = firstFrame();
    document.documentElement.className = '';
    open();
    expect(painted).toBe(expected);
    expect(isDark()).toBe(expected);
  });

  it.each(cases)('with the copy $copy and a dark system $dark, leaves the color of that theme', ({ copy, dark, expected }) => {
    mockSystem(dark);
    if (copy !== undefined) localStorage.setItem(COPY, copy);
    firstFrame();
    expect(themeColor().content).toBe(themeColor().dataset[expected ? 'dark' : 'light']);
  });

  it('comes after the color that it changes', () => {
    const meta = head.querySelector('meta[name=theme-color]')!;
    expect(meta.compareDocumentPosition(script!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each([true, false])('without localStorage follows a dark system %s', (dark) => {
    blockStorage();
    mockSystem(dark);
    expect(firstFrame()).toBe(dark);
  });
});
