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

  it('a tap that the browser gives to the page during the fade reaches its element', () => {
    mockViewTransitions();
    const button = document.createElement('button');
    const chosen = vi.fn();
    button.addEventListener('click', chosen);
    Object.assign(document, { elementFromPoint: () => button });
    crossfade(() => {});
    document.documentElement.dispatchEvent(Object.assign(new MouseEvent('pointerup', { bubbles: true }), { isPrimary: true }));
    expect(chosen).toHaveBeenCalledTimes(1);
    Reflect.deleteProperty(document, 'elementFromPoint');
  });
});
