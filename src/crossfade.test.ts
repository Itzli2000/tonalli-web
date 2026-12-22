import { crossfade } from './crossfade';
import { mockViewTransitions, removeViewTransitions } from './test/view-transition';

const fade = () => document.documentElement.dataset.fade;

describe('crossfade', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    removeViewTransitions();
    delete document.documentElement.dataset.fade;
  });

  it('without view transitions updates at once', () => {
    const update = vi.fn();
    crossfade(update);
    expect(update).toHaveBeenCalledTimes(1);
    expect(fade()).toBeUndefined();
  });

  it('with reduced motion updates at once, without a transition', () => {
    const transitions = mockViewTransitions();
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }));
    const update = vi.fn();
    crossfade(update);
    expect(update).toHaveBeenCalledTimes(1);
    expect(transitions).toHaveLength(0);
    expect(fade()).toBeUndefined();
  });

  it('updates inside a transition, marked on the page until it finishes', async () => {
    const transitions = mockViewTransitions();
    const update = vi.fn();
    crossfade(update);
    expect(update).not.toHaveBeenCalled();
    expect(fade()).toBe('period');
    transitions[0].update();
    expect(update).toHaveBeenCalledTimes(1);
    expect(fade()).toBe('period');
    await transitions[0].finish();
    expect(fade()).toBeUndefined();
  });

  it('a skipped transition leaves no mark and no unhandled rejection', async () => {
    const transitions = mockViewTransitions();
    crossfade(() => {});
    await transitions[0].skip();
    // Vitest fails the run when a rejection has no handler by now.
    await new Promise((resolve) => setTimeout(resolve));
    expect(fade()).toBeUndefined();
  });

  it('the end of a fade keeps the mark of the next one', async () => {
    const transitions = mockViewTransitions();
    crossfade(() => {});
    crossfade(() => {});
    await transitions[0].skip();
    expect(fade()).toBe('period');
    await transitions[1].finish();
    expect(fade()).toBeUndefined();
  });

  it('while another transition runs, as the one of the section change, updates at once and leaves it alone', () => {
    const transitions = mockViewTransitions();
    const matches = vi.spyOn(document.documentElement, 'matches').mockImplementation((selector) => selector === ':active-view-transition');
    const update = vi.fn();
    crossfade(update);
    matches.mockRestore();
    expect(update).toHaveBeenCalledTimes(1);
    expect(transitions).toHaveLength(0);
    expect(fade()).toBeUndefined();
  });

  it('while a dialog or a list is open updates at once, so a press inside it is not lost', () => {
    const transitions = mockViewTransitions();
    // Both turn off the rest of the page this way.
    document.body.style.pointerEvents = 'none';
    const update = vi.fn();
    crossfade(update);
    document.body.style.pointerEvents = '';
    expect(update).toHaveBeenCalledTimes(1);
    expect(transitions).toHaveLength(0);
    expect(fade()).toBeUndefined();
  });

  it('while a menu that leaves the page on is open updates at once, so a press inside it does not close it', () => {
    const transitions = mockViewTransitions();
    // The menu of the profile from lg: it does not turn off the rest of the page.
    const menu = document.createElement('div');
    menu.dataset.slot = 'popover-content';
    document.body.append(menu);
    const update = vi.fn();
    crossfade(update);
    menu.remove();
    expect(update).toHaveBeenCalledTimes(1);
    expect(transitions).toHaveLength(0);
    expect(fade()).toBeUndefined();
  });

  it('its own fade gives way to the next one', async () => {
    const transitions = mockViewTransitions();
    crossfade(() => {});
    const matches = vi.spyOn(document.documentElement, 'matches').mockReturnValue(true);
    crossfade(() => {});
    matches.mockRestore();
    expect(transitions).toHaveLength(2);
    await transitions[1].finish();
  });

  it('a tap that the browser gives to the page during the fade reaches its element', () => {
    mockViewTransitions();
    const button = document.createElement('button');
    const chosen = vi.fn();
    button.addEventListener('click', chosen);
    Object.assign(document, { elementFromPoint: () => button });
    crossfade(() => {});
    for (const type of ['pointerdown', 'pointerup']) {
      document.documentElement.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true }), { isPrimary: true }));
    }
    expect(chosen).toHaveBeenCalledTimes(1);
    Reflect.deleteProperty(document, 'elementFromPoint');
  });
});
