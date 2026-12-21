import { useSyncExternalStore } from 'react';

/** Tailwind's lg, where the layout has room for the sidebar. */
const LG = '(min-width: 64rem)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(LG);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** Whether the screen is at least as wide as Tailwind's lg. */
export const useWideScreen = () => useSyncExternalStore(subscribe, () => window.matchMedia(LG).matches);
