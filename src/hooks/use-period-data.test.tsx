import { act, renderHook, waitFor } from '@testing-library/react';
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

describe('usePeriodData', () => {
  it('loads, then shows what arrived', async () => {
    const { result } = renderHook(() => usePeriodData(async () => 'datos', '30d'));
    expect(result.current.state).toEqual({ kind: 'loading' });
    await waitFor(() => expect(result.current.state).toEqual({ kind: 'ready', data: 'datos' }));
  });

  it('says when it failed, and tries again from loading', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('caída')).mockResolvedValueOnce('datos');
    const { result } = renderHook(() => usePeriodData(load, '30d'));
    await waitFor(() => expect(result.current.state).toEqual({ kind: 'error' }));
    act(() => result.current.retry());
    expect(result.current.state).toEqual({ kind: 'loading' });
    await waitFor(() => expect(result.current.state).toEqual({ kind: 'ready', data: 'datos' }));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('a new key loads again from loading, with the load of that render', async () => {
    const { result, rerender } = renderHook(({ key }) => usePeriodData(async () => `datos de ${key}`, key), {
      initialProps: { key: '30d' },
    });
    await waitFor(() => expect(result.current.state).toEqual({ kind: 'ready', data: 'datos de 30d' }));
    rerender({ key: '7d' });
    expect(result.current.state).toEqual({ kind: 'loading' });
    await waitFor(() => expect(result.current.state).toEqual({ kind: 'ready', data: 'datos de 7d' }));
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
    expect(result.current.state).toEqual({ kind: 'ready', data: 'el último' });
  });

  it('an earlier failure arriving late does not hide the last answer', async () => {
    const answers = { first: later<string>(), second: later<string>() };
    const { result, rerender } = renderHook(({ key }) => usePeriodData(() => answers[key].promise, key), {
      initialProps: { key: 'first' as keyof typeof answers },
    });
    rerender({ key: 'second' });
    await act(async () => answers.second.resolve('el último'));
    await act(async () => answers.first.reject(new Error('tarde')));
    expect(result.current.state).toEqual({ kind: 'ready', data: 'el último' });
  });

  it('reload keeps what is on the screen until the new answer', async () => {
    const next = later<string>();
    const load = vi.fn().mockResolvedValueOnce('antes').mockReturnValueOnce(next.promise);
    const { result } = renderHook(() => usePeriodData(load, '30d'));
    await waitFor(() => expect(result.current.state).toEqual({ kind: 'ready', data: 'antes' }));
    act(() => result.current.reload());
    expect(result.current.state).toEqual({ kind: 'ready', data: 'antes' });
    await act(async () => next.resolve('después'));
    expect(result.current.state).toEqual({ kind: 'ready', data: 'después' });
  });

  it('show puts an answer of the period shown, and drops one of a period left behind', async () => {
    const { result, rerender } = renderHook(({ key }) => usePeriodData(async () => `datos ${key}`, key), { initialProps: { key: '30d' } });
    await waitFor(() => expect(result.current.state).toEqual({ kind: 'ready', data: 'datos 30d' }));
    act(() => result.current.show('nuevos', '30d'));
    expect(result.current.state).toEqual({ kind: 'ready', data: 'nuevos' });
    rerender({ key: '7d' });
    await waitFor(() => expect(result.current.state).toEqual({ kind: 'ready', data: 'datos 7d' }));
    act(() => result.current.show('viejos', '30d'));
    expect(result.current.state).toEqual({ kind: 'ready', data: 'datos 7d' });
  });
});

