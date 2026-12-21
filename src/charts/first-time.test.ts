import { renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { forgetAll, useFirstTime } from './first-time';

const isFirst = (name: string) => renderHook(() => useFirstTime(name), { wrapper: StrictMode });

describe('useFirstTime', () => {
  it('is true the first time and false when the screen opens again', () => {
    const first = isFirst('a');
    expect(first.result.current).toBe(true);
    first.unmount();
    expect(isFirst('a').result.current).toBe(false);
  });

  it('does not change while the screen is open', () => {
    const { result, rerender } = isFirst('a');
    rerender();
    expect(result.current).toBe(true);
  });

  it('counts each name on its own', () => {
    isFirst('a');
    expect(isFirst('b').result.current).toBe(true);
  });

  it('is true again after the page reloads, because it keeps nothing in the browser', () => {
    isFirst('a');
    expect(sessionStorage).toHaveLength(0);
    forgetAll(); // what a reload does to the memory of the page
    expect(isFirst('a').result.current).toBe(true);
  });
});
