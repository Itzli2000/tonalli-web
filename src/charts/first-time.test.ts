import { renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { useFirstTime } from './first-time';

const isFirst = (name: string) => renderHook(() => useFirstTime(name), { wrapper: StrictMode });

describe('useFirstTime', () => {
  beforeEach(() => sessionStorage.clear());

  it('is true the first time in the session and false after that', () => {
    expect(isFirst('a').result.current).toBe(true);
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

  it('without storage it never repeats: no motion', () => {
    const blocked = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(isFirst('a').result.current).toBe(false);
    blocked.mockRestore();
  });
});
