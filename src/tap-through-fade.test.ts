import { letTapsThrough } from './tap-through-fade';

const root = document.documentElement;
const chosen = vi.fn();
let button: HTMLButtonElement;
let under: Element | null;
let endLast = async () => {};

/** Starts a fade that the test ends. Skipping it ends it too, as in a browser. */
function startFade() {
  let end = () => {};
  const finished = new Promise<void>((resolve) => (end = resolve));
  const skipTransition = vi.fn(() => end());
  letTapsThrough({ finished, skipTransition } as unknown as ViewTransition);
  endLast = async () => {
    end();
    await finished;
  };
  return { skipTransition, end: endLast };
}

/** A pointer event, which jsdom may not have with its position. */
function pointer(type: 'pointerdown' | 'pointerup', target: Element, x = 30, y = 40) {
  target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), { isPrimary: true }));
}

describe('letTapsThrough', () => {
  beforeEach(() => {
    chosen.mockClear();
    button = document.body.appendChild(document.createElement('button'));
    button.addEventListener('click', chosen);
    under = button;
    Object.assign(document, { elementFromPoint: (x: number, y: number) => (x === 30 && y === 40 ? under : null) });
  });
  afterEach(async () => {
    // The next test starts with no fade.
    await endLast();
    button.remove();
    document.body.style.pointerEvents = '';
    Reflect.deleteProperty(document, 'elementFromPoint');
  });

  it('a tap that falls on the page ends the fade and reaches what is under it, once', async () => {
    await startFade().end();
    const { skipTransition } = startFade();
    pointer('pointerdown', root);
    pointer('pointerup', root);
    expect(skipTransition).toHaveBeenCalledTimes(1);
    expect(chosen).toHaveBeenCalledTimes(1);
  });

  it('also when the press starts before the fade', () => {
    pointer('pointerdown', button);
    startFade();
    pointer('pointerup', root);
    expect(chosen).toHaveBeenCalledTimes(1);
  });

  it('also when the press ends after the fade', async () => {
    const { end } = startFade();
    pointer('pointerdown', root);
    await end();
    pointer('pointerup', button);
    expect(chosen).toHaveBeenCalledTimes(1);
  });

  it('after the fade a press on the page is only that, as the one that closes an open list', async () => {
    await startFade().end();
    pointer('pointerdown', root);
    pointer('pointerup', root);
    expect(chosen).not.toHaveBeenCalled();
  });

  it('a press that closes an open list during the fade does not reach what is behind the list', () => {
    startFade();
    // An open list or dialog turns off the rest of the page this way, and it closes on the press.
    document.body.style.pointerEvents = 'none';
    pointer('pointerdown', root);
    document.body.style.pointerEvents = '';
    pointer('pointerup', root);
    expect(chosen).not.toHaveBeenCalled();
  });

  it('a press that started on another element is not given to the one under its end', () => {
    const other = document.body.appendChild(document.createElement('button'));
    pointer('pointerdown', other);
    startFade();
    pointer('pointerup', root);
    expect(chosen).not.toHaveBeenCalled();
    other.remove();
  });

  it('a tap that reaches its element is left to the browser', () => {
    const { skipTransition } = startFade();
    pointer('pointerdown', button);
    pointer('pointerup', button);
    expect(chosen).not.toHaveBeenCalled();
    expect(skipTransition).not.toHaveBeenCalled();
  });

  it('a drag is not a tap, and a tap on nothing goes nowhere', () => {
    startFade();
    pointer('pointerdown', root, 30, 90);
    pointer('pointerup', root);
    startFade();
    under = root;
    pointer('pointerdown', root);
    pointer('pointerup', root);
    expect(chosen).not.toHaveBeenCalled();
  });
});
