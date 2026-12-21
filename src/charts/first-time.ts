import { useEffect, useState } from 'react';

function seen(key: string): boolean {
  try {
    return sessionStorage.getItem(key) !== null;
  } catch {
    // Storage can be blocked. Without memory it is better not to move than to move every time.
    return true;
  }
}

/** Whether this is the first time in the session that something is shown, for what moves only once. */
export function useFirstTime(name: string): boolean {
  const key = `seen:${name}`;
  const [first] = useState(() => !seen(key));
  useEffect(() => {
    if (!first) return;
    try {
      sessionStorage.setItem(key, '1');
    } catch {
      // Full or read-only: the worst case is one more run.
    }
  }, [first, key]);
  return first;
}
