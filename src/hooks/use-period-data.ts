import { useEffect, useEffectEvent, useRef, useState } from 'react';

/** What a screen has of its period: still loading, failed, or the answer. */
export type PeriodData<T> = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; data: T };

/**
 * Loads the data of a screen again whenever `key` (its period) changes, from the skeleton.
 * Only the answer of the last request counts, although an earlier one arrives after it.
 * `retry` starts over from the skeleton; `reload` keeps what is on the screen until the new answer.
 * `show` puts an answer that the screen asked for itself, such as after syncing, but only while its period is still the one shown.
 */
export function usePeriodData<T>(
  load: () => Promise<T>,
  key: string,
): { state: PeriodData<T>; retry: () => void; reload: () => void; show: (data: T, forKey: string) => void } {
  const [state, setState] = useState<PeriodData<T>>({ kind: 'loading' });
  const [shownKey, setShownKey] = useState(key);
  const [attempt, setAttempt] = useState(0);
  // A new period is the skeleton in this same render, so the cards of the one before never show with it.
  if (shownKey !== key) {
    setShownKey(key);
    setState({ kind: 'loading' });
  }
  const loadNow = useEffectEvent(load);
  // The key of the last render, for answers that arrive after the period changed.
  const currentKey = useRef(key);
  useEffect(() => {
    currentKey.current = key;
  }, [key]);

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
    show: (data, forKey) => {
      if (forKey === currentKey.current) setState({ kind: 'ready', data });
    },
  };
}
