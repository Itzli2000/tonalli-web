import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/routes';
import { ErrorScreen } from './ErrorScreen';

describe('ErrorScreen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reloads the page', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    render(<ErrorScreen />);
    expect(screen.getByRole('heading', { level: 1, name: 'Algo salió mal' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Recargar' }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  // The date of the header breaks, so the shell does too.
  it('also covers what is around the screens', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('broken');
    });
    render(<RouterProvider router={createMemoryRouter(routes)} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal');
    expect(screen.getByRole('main')).toContainElement(screen.getByRole('button', { name: 'Recargar' }));
  });
});
