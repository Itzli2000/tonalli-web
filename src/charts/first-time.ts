import { useEffect, useState } from 'react';

/** Lives as long as the page: moving between screens keeps it and a reload clears it. */
const seen = new Set<string>();

/** Whether this is the first time since the page loaded that something is shown, for what moves only once. */
export function useFirstTime(name: string): boolean {
  const [first] = useState(() => !seen.has(name));
  useEffect(() => {
    seen.add(name);
  }, [name]);
  return first;
}

/** Starts over, as a reload does. For the tests, which share one page. */
export function forgetAll(): void {
  seen.clear();
}
