import { useLayoutEffect, useRef, useState } from 'react';

/**
 * The size of an element in pixels, kept up to date. Charts are drawn at their real size, not
 * scaled with a viewBox, so their text is always 12 px.
 */
export function useSize<T extends HTMLElement>(initial: { width: number; height: number }) {
  const ref = useRef<T>(null);
  const [size, setSize] = useState(initial);

  useLayoutEffect(() => {
    // jsdom has no ResizeObserver: tests draw at the initial size.
    if (!ref.current || typeof ResizeObserver === 'undefined') return;
    const element = ref.current;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { ref, ...size };
}
