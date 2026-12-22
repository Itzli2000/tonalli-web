/** The fade that a tap can end, the press that is on its way, and when a tap was last given to its element. */
let fade: ViewTransition | null = null;
let press: { target: EventTarget | null; x: number; y: number } | null = null;
let givenAt: number | null = null;

/** How far a finger moves in a tap, and how long the browser takes to send the click of its own. */
const TAP_PX = 10;
const CLICK_MS = 500;

/**
 * While the browser fades a page it shows pictures of it, and a tap falls on <html> instead of on what is
 * under the finger. With this the tap ends the fade and reaches its element, so a quick choice is not lost.
 */
export function letTapsThrough(transition: ViewTransition): void {
  fade = transition;
  // Asked for in each fade and added once. They stay, because a finger can go up after the fade.
  document.addEventListener('pointerdown', onPress, true);
  document.addEventListener('pointerup', onRelease, true);
  document.addEventListener('click', onClick, true);
}

function onPress({ target, clientX: x, clientY: y }: PointerEvent) {
  press = { target, x, y };
  givenAt = null;
}

function onRelease(event: PointerEvent) {
  const { target, clientX, clientY, ctrlKey, metaKey, shiftKey } = event;
  const start = press;
  press = null;
  const root = document.documentElement;
  if (target !== root && start?.target !== root) return;
  if (!event.isPrimary || event.button !== 0) return;
  if (start && Math.hypot(clientX - start.x, clientY - start.y) > TAP_PX) return;
  fade?.skipTransition();
  const under = document.elementFromPoint(clientX, clientY);
  if (!under || under === root) return;
  givenAt = event.timeStamp;
  under.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY, ctrlKey, metaKey, shiftKey }));
}

/** Some browsers send the click too, and Safari does not. It would be a second one, so it stops here. */
function onClick(event: MouseEvent) {
  if (!event.isTrusted || givenAt === null || event.timeStamp - givenAt > CLICK_MS) return;
  givenAt = null;
  event.preventDefault();
  event.stopImmediatePropagation();
}
