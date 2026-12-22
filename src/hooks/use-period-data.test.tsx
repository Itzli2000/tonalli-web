import { act, renderHook, waitFor } from '@testing-library/react';
import { mockViewTransitions, removeViewTransitions } from '../test/view-transition';
import { usePeriodData } from './use-period-data';

/** A promise to settle from the test, to choose the order of the answers. */
function later<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

/** What the screen has: the answer of `key`, and whether it waits for another one. */
const ready = (data: string, key: string, waiting = false) => ({ kind: 'ready', data, key, waiting });

describe('usePeriodData', () => {
  afterEach(removeViewTransitions);

  it('loads, then shows what arrived', async () => {
    const { result } = renderHook(() => usePeriodData(async () => 'datos', '30d'));
    expect(result.current.state).toEqual({ kind: 'loading' });
    await waitFor(() => expect(result.current.state).toEqual(ready('datos', '30d')));
  });

  it('says when it failed, and tries again from loading', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('caída')).mockResolvedValueOnce('datos');
    const { result } = renderHook(() => usePeriodData(load, '30d'));
    await waitFor(() => expect(result.current.state).toEqual({ kind: 'error', error: new Error('caída') }));
    act(() => result.current.retry());
    expect(result.current.state).toEqual({ kind: 'loading' });
    await waitFor(() => expect(result.current.state).toEqual(ready('datos', '30d')));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('a new key keeps the data and waits, with the load of that render', async () => {
    const { result, rerender } = renderHook(({ key }) => usePeriodData(async () => `datos de ${key}`, key), {
      initialProps: { key: '30d' },
    });
    await waitFor(() => expect(result.current.state).toEqual(ready('datos de 30d', '30d')));
    rerender({ key: '7d' });
    expect(result.current.state).toEqual(ready('datos de 30d', '30d', true));
    await waitFor(() => expect(result.current.state).toEqual(ready('datos de 7d', '7d')));
  });

  it('from loading or error, a new key starts from loading', async () => {
    const answers = { a: later<string>(), b: later<string>(), c: later<string>() };
    const { result, rerender } = renderHook(({ key }) => usePeriodData(() => answers[key].promise, key), {
      initialProps: { key: 'a' as keyof typeof answers },
    });
    rerender({ key: 'b' });
    expect(result.current.state).toEqual({ kind: 'loading' });
    await act(async () => answers.b.reject(new Error('caída')));
    expect(result.current.state).toEqual({ kind: 'error', error: new Error('caída') });
    rerender({ key: 'c' });
    expect(result.current.state).toEqual({ kind: 'loading' });
  });

  it('an error after a new key is error, at once, and retry starts from loading', async () => {
    const transitions = mockViewTransitions();
    const load = vi.fn().mockResolvedValueOnce('antes').mockRejectedValueOnce(new Error('caída')).mockResolvedValueOnce('después');
    const { result, rerender } = renderHook(({ key }) => usePeriodData<string>(load, key), { initialProps: { key: '30d' } });
    await waitFor(() => expect(result.current.state).toEqual(ready('antes', '30d')));
    rerender({ key: '7d' });
    await waitFor(() => expect(result.current.state).toEqual({ kind: 'error', error: new Error('caída') }));
    act(() => result.current.retry());
    expect(result.current.state).toEqual({ kind: 'loading' });
    await waitFor(() => expect(result.current.state).toEqual(ready('después', '7d')));
    expect(transitions).toHaveLength(0);
  });

  it('going back to the period on the screen stops waiting', async () => {
    const { result, rerender } = renderHook(({ key }) => usePeriodData(() => (key === '30d' ? Promise.resolve('datos') : new Promise<string>(() => {})), key), {
      initialProps: { key: '30d' },
    });
    await waitFor(() => expect(result.current.state).toEqual(ready('datos', '30d')));
    rerender({ key: '7d' });
    expect(result.current.state).toEqual(ready('datos', '30d', true));
    rerender({ key: '30d' });
    expect(result.current.state).toEqual(ready('datos', '30d'));
    await act(async () => {});
  });

  it('fades to the answer of a new key; the first answer, reload and show do not fade', async () => {
    const transitions = mockViewTransitions();
    const { result, rerender } = renderHook(({ key }) => usePeriodData(async () => `datos ${key}`, key), { initialProps: { key: '30d' } });
    await waitFor(() => expect(result.current.state).toEqual(ready('datos 30d', '30d')));
    await act(async () => result.current.reload());
    act(() => result.current.show('nuevos', '30d'));
    expect(transitions).toHaveLength(0);
    rerender({ key: '7d' });
    await waitFor(() => expect(transitions).toHaveLength(1));
    expect(result.current.state).toEqual(ready('nuevos', '30d', true));
    act(() => transitions[0].update());
    expect(result.current.state).toEqual(ready('datos 7d', '7d'));
  });

  it('a choice made while a fade starts leaves its answer behind', async () => {
    const transitions = mockViewTransitions();
    const last = later<string>();
    const { result, rerender } = renderHook(({ key }) => usePeriodData(() => (key === 'todo' ? last.promise : Promise.resolve(`datos ${key}`)), key), {
      initialProps: { key: '30d' },
    });
    await waitFor(() => expect(result.current.state).toEqual(ready('datos 30d', '30d')));
    rerender({ key: '7d' });
    await waitFor(() => expect(transitions).toHaveLength(1));
    rerender({ key: 'todo' });
    act(() => transitions[0].update());
    expect(result.current.state).toEqual(ready('datos 30d', '30d', true));
    await act(async () => last.resolve('datos todo'));
    act(() => transitions[1].update());
    expect(result.current.state).toEqual(ready('datos todo', 'todo'));
  });

  it('the same key does not load again', async () => {
    const load = vi.fn(async () => 'datos');
    const { result, rerender } = renderHook(() => usePeriodData(load, '30d'));
    await waitFor(() => expect(result.current.state.kind).toBe('ready'));
    rerender();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('only the last answer counts, although an earlier one arrives after it', async () => {
    const answers = { first: later<string>(), second: later<string>() };
    const { result, rerender } = renderHook(({ key }) => usePeriodData(() => answers[key].promise, key), {
      initialProps: { key: 'first' as keyof typeof answers },
    });
    rerender({ key: 'second' });
    await act(async () => answers.second.resolve('el último'));
    await act(async () => answers.first.resolve('el primero'));
    expect(result.current.state).toEqual(ready('el último', 'second'));
  });

  it('an earlier failure arriving late does not hide the last answer', async () => {
    const answers = { first: later<string>(), second: later<string>() };
    const { result, rerender } = renderHook(({ key }) => usePeriodData(() => answers[key].promise, key), {
      initialProps: { key: 'first' as keyof typeof answers },
    });
    rerender({ key: 'second' });
    await act(async () => answers.second.resolve('el último'));
    await act(async () => answers.first.reject(new Error('tarde')));
    expect(result.current.state).toEqual(ready('el último', 'second'));
  });

  it('reload keeps what is on the screen until the new answer', async () => {
    const next = later<string>();
    const load = vi.fn().mockResolvedValueOnce('antes').mockReturnValueOnce(next.promise);
    const { result } = renderHook(() => usePeriodData(load, '30d'));
    await waitFor(() => expect(result.current.state).toEqual(ready('antes', '30d')));
    act(() => result.current.reload());
    expect(result.current.state).toEqual(ready('antes', '30d'));
    await act(async () => next.resolve('después'));
    expect(result.current.state).toEqual(ready('después', '30d'));
  });

  it('show puts an answer of the period shown, and drops one of a period left behind', async () => {
    const { result, rerender } = renderHook(({ key }) => usePeriodData(async () => `datos ${key}`, key), { initialProps: { key: '30d' } });
    await waitFor(() => expect(result.current.state).toEqual(ready('datos 30d', '30d')));
    act(() => result.current.show('nuevos', '30d'));
    expect(result.current.state).toEqual(ready('nuevos', '30d'));
    rerender({ key: '7d' });
    await waitFor(() => expect(result.current.state).toEqual(ready('datos 7d', '7d')));
    act(() => result.current.show('viejos', '30d'));
    expect(result.current.state).toEqual(ready('datos 7d', '7d'));
  });
});

