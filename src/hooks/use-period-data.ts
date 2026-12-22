import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { crossfade } from '@/crossfade';

/**
 * What a screen has of its period: still loading, failed, or an answer. `key` is the period the answer is
 * of, and `waiting` is true from a new choice until its own answer: meanwhile the screen has the old one.
 */
export type PeriodData<T> = { kind: 'loading' } | { kind: 'error'; error: unknown } | { kind: 'ready'; data: T; key: string; waiting: boolean };

type Stored<T> = { kind: 'loading' } | { kind: 'error'; error: unknown } | { kind: 'ready'; data: T; key: string };

/**
 * Loads the data of a screen again whenever `key` (its period) changes. The answer on the screen stays
 * until the new one arrives, and the page fades from one to the other. Without an answer, a new key starts from the skeleton.
 * Only the answer of the last request counts, although an earlier one arrives after it.
 * `retry` starts over from the skeleton; `reload` keeps what is on the screen until the new answer.
 * `show` puts an answer that the screen asked for itself, such as after syncing, but only while its period is still the one chosen.
 */
export function usePeriodData<T>(
  load: () => Promise<T>,
  key: string,
): { state: PeriodData<T>; retry: () => void; reload: () => void; show: (data: T, forKey: string) => void } {
  const [stored, setStored] = useState<Stored<T>>({ kind: 'loading' });
  const [chosenKey, setChosenKey] = useState(key);
  const [attempt, setAttempt] = useState(0);
  // An error is of the period before: the new one is the skeleton in this same render.
  if (chosenKey !== key) {
    setChosenKey(key);
    if (stored.kind === 'error') setStored({ kind: 'loading' });
  }
  const loadNow = useEffectEvent(load);
  const hasAnotherPeriod = useEffectEvent(() => stored.kind === 'ready' && stored.key !== key);
  // The key of the last render, for answers that arrive after the period changed.
  const currentKey = useRef(key);
  useEffect(() => {
    currentKey.current = key;
  }, [key]);

  useEffect(() => {
    let last = true;
    // The browser runs the update of a fade a moment later: by then there can be a newer choice.
    const put = (data: T) => last && setStored({ kind: 'ready', data, key });
    loadNow().then(
      (data) => {
        if (last && hasAnotherPeriod()) crossfade(() => put(data));
        else put(data);
      },
      (error: unknown) => last && setStored({ kind: 'error', error }),
    );
    return () => {
      last = false;
    };
  }, [key, attempt]);

  return {
    state: stored.kind === 'ready' ? { ...stored, waiting: stored.key !== key } : stored,
    retry: () => {
      setStored({ kind: 'loading' });
      setAttempt((n) => n + 1);
    },
    reload: () => setAttempt((n) => n + 1),
    show: (data, forKey) => {
      if (forKey === currentKey.current) setStored({ kind: 'ready', data, key: forKey });
    },
  };
}
