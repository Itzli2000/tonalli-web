import { letTapsThrough } from './tap-through-fade';

const root = document.documentElement;
const skipTransition = vi.fn();
const chosen = vi.fn();
let button: HTMLButtonElement;
let under: Element | null;

/** A pointer event, which jsdom may not have with its position. */
function pointer(type: 'pointerdown' | 'pointerup', target: Element, x = 30, y = 40) {
  target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), { isPrimary: true }));
}

describe('letTapsThrough', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    button = document.body.appendChild(document.createElement('button'));
    button.addEventListener('click', chosen);
    under = button;
    Object.assign(document, { elementFromPoint: (x: number, y: number) => (x === 30 && y === 40 ? under : null) });
    letTapsThrough({ skipTransition } as unknown as ViewTransition);
  });
  afterEach(() => {
    button.remove();
    Reflect.deleteProperty(document, 'elementFromPoint');
  });

  it('a tap that falls on the page ends the fade and reaches what is under it, once', () => {
    letTapsThrough({ skipTransition } as unknown as ViewTransition);
    pointer('pointerdown', root);
    pointer('pointerup', root);
    expect(skipTransition).toHaveBeenCalledTimes(1);
    expect(chosen).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['starts before the fade', () => button, () => root],
    ['ends after the fade', () => root, () => button],
  ])('also when the press %s', (_, down, up) => {
    pointer('pointerdown', down());
    pointer('pointerup', up());
    expect(chosen).toHaveBeenCalledTimes(1);
  });

  it('a tap that reaches its element is left to the browser', () => {
    pointer('pointerdown', button);
    pointer('pointerup', button);
    expect(chosen).not.toHaveBeenCalled();
    expect(skipTransition).not.toHaveBeenCalled();
  });

  it('a drag is not a tap, and a tap on nothing goes nowhere', () => {
    pointer('pointerdown', root, 30, 90);
    pointer('pointerup', root);
    under = root;
    pointer('pointerdown', root);
    pointer('pointerup', root);
    expect(chosen).not.toHaveBeenCalled();
  });
});
