import { flushSync } from 'react-dom';
import { isPageCovered, letTapsThrough } from './tap-through-fade';

/** The fade that is running. The end of one that another skipped must not take the mark off the new one. */
let running: ViewTransition | null = null;

/** Whether the page is in a transition of someone else: the router's, when the section changes. */
function inAnotherTransition(): boolean {
  if (running) return false;
  try {
    return document.documentElement.matches(':active-view-transition');
  } catch {
    // A browser without the selector.
    return false;
  }
}

/** Whether a menu that leaves the rest of the page on is open, as the one of the profile from lg. */
const isMenuOpen = () => document.querySelector('[data-slot=popover-content]') !== null;

/**
 * Runs a change of state inside a 220 ms fade of the page, or at once without support or with reduced motion.
 * Also at once during the section change: a fade would skip its transition, and the screen is already leaving.
 * And with a dialog, a list or a menu open: in a fade a press inside it falls on <html>, outside, and would close it.
 */
export function crossfade(update: () => void): void {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reduced || !document.startViewTransition || inAnotherTransition() || isPageCovered() || isMenuOpen()) {
    update();
    return;
  }
  const root = document.documentElement;
  // The styles tell this fade from the one of the section change by this mark.
  root.dataset.fade = 'period';
  const transition = document.startViewTransition(() => flushSync(update));
  running = transition;
  const end = () => {
    if (running !== transition) return;
    running = null;
    delete root.dataset.fade;
  };
  // Another transition, or a hidden page, skips the fade and rejects `ready`: the update runs all the same.
  transition.ready.catch(() => {});
  transition.finished.then(end, end);
  letTapsThrough(transition);
}
