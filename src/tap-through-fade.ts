/** The fade that is running, the press that is on its way, and when a tap was last given to its element. */
let fade: ViewTransition | null = null;
let press: Press | null = null;
let givenAt: number | null = null;

interface Press {
  target: Element;
  x: number;
  y: number;
  /** It started during a fade, so its target is <html> and not what is under the finger. */
  inFade: boolean;
}

/** How far a finger moves in a tap, and how long the browser takes to send the click of its own. */
const TAP_PX = 10;
const CLICK_MS = 500;

/**
 * While the browser fades a page it shows pictures of it, and a tap falls on <html> instead of on what is
 * under the finger. With this a tap during `transition` ends it and is a click on its element, so a quick
 * choice is not lost. Only a click: a Select opens on the press of a mouse, so that press is still lost.
 */
export function letTapsThrough(transition: ViewTransition): void {
  fade = transition;
  const end = () => {
    if (fade === transition) fade = null;
  };
  transition.finished.then(end, end);
}

// From the start, to know where a press began before the first fade.
document.addEventListener('pointerdown', onPress, true);
document.addEventListener('pointerup', onRelease, true);
document.addEventListener('click', onClick, true);

/** Whether a list or a dialog is open: it turns off the rest of the page. */
export const isPageCovered = () => getComputedStyle(document.body).pointerEvents === 'none';

function onPress({ target, clientX: x, clientY: y }: PointerEvent) {
  givenAt = null;
  // With a list or a dialog open this press closes it, and is not for what is behind.
  press = isPageCovered() ? null : { target: target as Element, x, y, inFade: fade !== null };
}

function onRelease(event: PointerEvent) {
  const { target, clientX, clientY, ctrlKey, metaKey, shiftKey } = event;
  const start = press;
  press = null;
  const root = document.documentElement;
  if (!start || !event.isPrimary || event.button !== 0) return;
  const lost = start.inFade ? start.target === root : fade !== null && target === root;
  if (!lost || Math.hypot(clientX - start.x, clientY - start.y) > TAP_PX) return;
  fade?.skipTransition();
  const under = document.elementFromPoint(clientX, clientY);
  if (!under || under === root) return;
  // A press that began on an element is a tap only if it ends on it.
  if (!start.inFade && !start.target.contains(under) && !under.contains(start.target)) return;
  givenAt = event.timeStamp;
  under.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY, ctrlKey, metaKey, shiftKey }));
}

/** Some browsers send the click too, and others do not. It would be a second one, so it stops here. */
function onClick(event: MouseEvent) {
  if (!event.isTrusted || givenAt === null || event.timeStamp - givenAt > CLICK_MS) return;
  givenAt = null;
  event.preventDefault();
  event.stopImmediatePropagation();
}
