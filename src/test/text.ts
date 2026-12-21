import type { MatcherFunction } from '@testing-library/react';

/** A paragraph by its whole text, also when parts of it are in their own elements. */
export const paragraph =
  (text: string): MatcherFunction =>
  (_, element) =>
    element?.tagName === 'P' && element.textContent === text;
