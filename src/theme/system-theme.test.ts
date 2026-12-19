import { followSystemTheme } from './system-theme';

function mockColorScheme(dark: boolean) {
  let listener: (() => void) | undefined;
  const query = {
    matches: dark,
    addEventListener: (_: string, fn: () => void) => (listener = fn),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('matchMedia', () => query);
  return {
    change(nextDark: boolean) {
      query.matches = nextDark;
      listener?.();
    },
  };
}

describe('followSystemTheme', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('adds the dark class when the system prefers dark', () => {
    mockColorScheme(true);
    const root = document.createElement('html');
    followSystemTheme(root);
    expect(root.classList.contains('dark')).toBe(true);
  });

  it('follows the system when it changes', () => {
    const system = mockColorScheme(false);
    const root = document.createElement('html');
    followSystemTheme(root);
    expect(root.classList.contains('dark')).toBe(false);
    system.change(true);
    expect(root.classList.contains('dark')).toBe(true);
  });
});
