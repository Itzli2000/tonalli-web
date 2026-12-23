import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { mockFetch } from '@/test/mock-fetch';
import { mockWideScreen } from '@/test/wide-screen';
import { AppShell } from './AppShell';

describe('the header of AppShell', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-09-30T18:00:00Z') });
    render(<RouterProvider router={createMemoryRouter([{ path: '*', element: <AppShell /> }])} />);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('has the logo next to the name, and the link is still called "Tonalli"', () => {
    const link = screen.getByRole('link', { name: 'Tonalli' });
    expect(link.querySelector('svg[aria-hidden=true]')).toBeInTheDocument();
  });

  // The shell has a navigation only with a session, and only then these classes with "nav" apply.
  it('without a session shows the short weekday below 360 px and the full date from there', () => {
    expect(screen.getByText('Mié 30 de septiembre')).toHaveClass('min-[360px]:hidden');
    expect(screen.getByText('Miércoles 30 de septiembre')).toHaveClass('max-[360px]:sr-only');
    expect(screen.getByText('Mié 30 sep')).toHaveClass('hidden');
  });

  it('with a session shows the short weekday up to lg, and also the short month below 360 px', () => {
    expect(screen.getByText('Mié 30 de septiembre')).toHaveClass(
      'group-has-[nav]/shell:max-[360px]:hidden', 'group-has-[nav]/shell:min-[360px]:max-lg:inline',
    );
    expect(screen.getByText('Miércoles 30 de septiembre')).toHaveClass('group-has-[nav]/shell:max-lg:sr-only');
    expect(screen.getByText('Mié 30 sep')).toHaveClass('group-has-[nav]/shell:max-[360px]:inline');
  });

  it('gives a screen reader only the full date', () => {
    expect(screen.getByText('Mié 30 sep')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Mié 30 de septiembre')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Miércoles 30 de septiembre')).not.toHaveAttribute('aria-hidden');
  });
});

describe('the top of the header', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is the same for the header and the profile button on a phone', async () => {
    mockWideScreen(false);
    mockFetch({ status: 200, body: { id: '1', email: 'demo@example.com' } }, new TypeError('Failed to fetch'));
    render(<RouterProvider router={createMemoryRouter([{ path: '*', element: <AppShell /> }])} />);
    const profile = await screen.findByRole('button', { name: /demo@example\.com/ });
    expect(profile.parentElement).toHaveClass('top-(--header-top)');
    expect(screen.getByRole('banner')).toHaveClass('pt-(--header-top)');
  });
});
