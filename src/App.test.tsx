import { render, screen } from '@testing-library/react';
import { App } from './App';

describe('App', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {}))));
  afterEach(() => vi.unstubAllGlobals());

  it('shows the Tonalli title', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Tonalli' })).toBeInTheDocument();
  });
});
