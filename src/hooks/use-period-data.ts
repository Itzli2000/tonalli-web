import { useEffect, useEffectEvent, useState } from 'react';

/** What a screen has of its period: still loading, failed, or the answer. */
export type PeriodData<T> = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; data: T };

/**
 * Loads the data of a screen again whenever `key` (its period) changes, from the skeleton.
 * Only the answer of the last request counts, although an earlier one arrives after it.
 * `retry` starts over from the skeleton; `reload` keeps what is on the screen until the new answer.
 */
export function usePeriodData<T>(load: () => Promise<T>, key: string): { state: PeriodData<T>; retry: () => void; reload: () => void } {
  const [state, setState] = useState<PeriodData<T>>({ kind: 'loading' });
  const [shownKey, setShownKey] = useState(key);
  const [attempt, setAttempt] = useState(0);
  // A new period is the skeleton in this same render, so the cards of the one before never show with it.
  if (shownKey !== key) {
    setShownKey(key);
    setState({ kind: 'loading' });
  }
  const loadNow = useEffectEvent(load);

  useEffect(() => {
    let last = true;
    loadNow().then(
      (data) => last && setState({ kind: 'ready', data }),
      () => last && setState({ kind: 'error' }),
    );
    return () => {
      last = false;
    };
  }, [key, attempt]);

  return {
    state,
    retry: () => {
      setState({ kind: 'loading' });
      setAttempt((n) => n + 1);
    },
    reload: () => setAttempt((n) => n + 1),
  };
}
