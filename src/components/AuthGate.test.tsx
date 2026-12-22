import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { SESSION_EXPIRED } from '@/api/http';
import { syncTheme } from '@/theme/theme';
import { mockFetch } from '../test/mock-fetch';
import { AuthGate } from './AuthGate';

vi.mock('@/theme/theme', () => ({ syncTheme: vi.fn(async () => {}) }));

const ME = { id: '0b6c7c2e-0000-4000-8000-000000000001', email: 'user@example.com' };
const UNAUTHENTICATED = { error: 'UNAUTHENTICATED', message: 'Sign in to continue' };

describe('AuthGate', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the login form when /auth/me answers 401', async () => {
    mockFetch({ status: 401, body: UNAUTHENTICATED });
    render(<AuthGate>contenido</AuthGate>, { wrapper: MemoryRouter });
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.queryByText('contenido')).not.toBeInTheDocument();
  });

  it('shows "API no disponible" when the API is unreachable', async () => {
    mockFetch(new TypeError('Failed to fetch'));
    render(<AuthGate>contenido</AuthGate>, { wrapper: MemoryRouter });
    expect(await screen.findByText('API no disponible')).toBeInTheDocument();
  });

  it('shows the content when there is a session', async () => {
    mockFetch({ status: 200, body: ME });
    render(<AuthGate>contenido</AuthGate>, { wrapper: MemoryRouter });
    expect(await screen.findByText('contenido')).toBeInTheDocument();
  });

  it('after a successful login the content appears', async () => {
    mockFetch({ status: 401, body: UNAUTHENTICATED }, { status: 200, body: ME });
    render(<AuthGate>contenido</AuthGate>, { wrapper: MemoryRouter });
    await userEvent.type(await screen.findByLabelText('Correo'), ME.email);
    await userEvent.type(screen.getByLabelText('Contraseña'), 'correct horse battery');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('contenido')).toBeInTheDocument();
  });

  it('brings the theme of the user once each time there is a session, and not before', async () => {
    vi.mocked(syncTheme).mockClear();
    mockFetch({ status: 401, body: UNAUTHENTICATED }, { status: 200, body: ME }, { status: 200, body: ME });
    const { rerender } = render(<AuthGate>contenido</AuthGate>, { wrapper: MemoryRouter });
    const signIn = async () => {
      await userEvent.type(await screen.findByLabelText('Correo'), ME.email);
      await userEvent.type(screen.getByLabelText('Contraseña'), 'correct horse battery');
      await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
      await screen.findByText('contenido');
    };
    await screen.findByLabelText('Correo');
    expect(syncTheme).not.toHaveBeenCalled();
    await signIn();
    rerender(<AuthGate>contenido</AuthGate>);
    expect(syncTheme).toHaveBeenCalledTimes(1);

    act(() => void window.dispatchEvent(new Event(SESSION_EXPIRED)));
    await screen.findByLabelText('Correo');
    expect(syncTheme).toHaveBeenCalledTimes(1);
    await signIn();
    expect(syncTheme).toHaveBeenCalledTimes(2);
  });

  // A new element would run the animation again.
  it('the logo above the title stays the same while the person types and fails to sign in', async () => {
    mockFetch({ status: 401, body: UNAUTHENTICATED }, { status: 401, body: { error: 'INVALID_CREDENTIALS', message: '' } });
    const { container } = render(<AuthGate>contenido</AuthGate>, { wrapper: MemoryRouter });
    const title = await screen.findByRole('heading', { level: 1, name: 'Inicia sesión' });
    const logo = container.querySelector('svg');
    expect(logo?.nextElementSibling).toBe(title);

    await userEvent.type(screen.getByLabelText('Correo'), ME.email);
    await userEvent.type(screen.getByLabelText('Contraseña'), 'wrong horse battery');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByRole('alert');
    act(() => void window.dispatchEvent(new Event(SESSION_EXPIRED)));
    expect(container.querySelector('svg')).toBe(logo);
  });
});
