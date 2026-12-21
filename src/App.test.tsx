import { render, screen } from '@testing-library/react';
import { App } from './App';

describe('App', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {}))));
  afterEach(() => vi.unstubAllGlobals());

  it('shows the header while the session is being checked', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Tonalli' })).toBeInTheDocument();
  });
});
