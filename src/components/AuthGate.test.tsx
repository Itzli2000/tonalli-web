import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockFetch } from '../test/mock-fetch';
import { AuthGate } from './AuthGate';

const ME = { id: '0b6c7c2e-0000-4000-8000-000000000001', email: 'user@example.com' };
const UNAUTHENTICATED = { error: 'UNAUTHENTICATED', message: 'Sign in to continue' };

describe('AuthGate', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the login form when /auth/me answers 401', async () => {
    mockFetch({ status: 401, body: UNAUTHENTICATED });
    render(<AuthGate>contenido</AuthGate>);
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.queryByText('contenido')).not.toBeInTheDocument();
  });

  it('shows "API no disponible" when the API is unreachable', async () => {
    mockFetch(new TypeError('Failed to fetch'));
    render(<AuthGate>contenido</AuthGate>);
    expect(await screen.findByText('API no disponible')).toBeInTheDocument();
  });

  it('shows the content when there is a session', async () => {
    mockFetch({ status: 200, body: ME });
    render(<AuthGate>contenido</AuthGate>);
    expect(await screen.findByText('contenido')).toBeInTheDocument();
  });

  it('after a successful login the content appears', async () => {
    mockFetch({ status: 401, body: UNAUTHENTICATED }, { status: 200, body: ME });
    render(<AuthGate>contenido</AuthGate>);
    await userEvent.type(await screen.findByLabelText('Correo'), ME.email);
    await userEvent.type(screen.getByLabelText('Contraseña'), 'correct horse battery');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('contenido')).toBeInTheDocument();
  });

  it('logout returns to the login form', async () => {
    mockFetch({ status: 200, body: ME }, { status: 204 });
    render(<AuthGate>contenido</AuthGate>);
    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument();
  });
});
