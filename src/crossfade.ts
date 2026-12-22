import { flushSync } from 'react-dom';
import { letTapsThrough } from './tap-through-fade';

/** The last fade started. The end of one that another skipped must not take the mark off the new one. */
let latest: ViewTransition | null = null;

/** Runs a change of state inside a 220 ms fade of the page, or at once without support or with reduced motion. */
export function crossfade(update: () => void): void {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reduced || !document.startViewTransition) {
    update();
    return;
  }
  const root = document.documentElement;
  // The styles tell this fade from the one of the section change by this mark.
  root.dataset.fade = 'period';
  const transition = document.startViewTransition(() => flushSync(update));
  latest = transition;
  const end = () => {
    if (latest === transition) delete root.dataset.fade;
  };
  // Another transition, or a hidden page, skips the fade and rejects `ready`: the update runs all the same.
  transition.ready.catch(() => {});
  transition.finished.then(end, end);
  letTapsThrough(transition);
}
