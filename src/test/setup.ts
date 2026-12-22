import '@testing-library/jest-dom/vitest';
import { forgetAll } from '@/charts/first-time';

afterEach(forgetAll);

// jsdom has no scrollTo and prints an error on each call. Not a stubbed global: unstubAllGlobals would bring that back.
window.scrollTo = () => {};
