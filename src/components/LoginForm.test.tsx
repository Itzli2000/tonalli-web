import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockFetch } from '../test/mock-fetch';
import { LoginForm } from './LoginForm';

async function submit() {
  await userEvent.type(screen.getByLabelText('Correo'), 'user@example.com');
  await userEvent.type(screen.getByLabelText('Contraseña'), 'wrong horse battery');
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
}

describe('LoginForm', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the Spanish message for INVALID_CREDENTIALS', async () => {
    mockFetch({ status: 401, body: { error: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect' } });
    render(<LoginForm onSignedIn={vi.fn()} />);
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos');
  });

  it('shows the Spanish message for RATE_LIMITED', async () => {
    mockFetch({ status: 429, body: { error: 'RATE_LIMITED', message: 'Too many attempts, try again in a minute' } });
    render(<LoginForm onSignedIn={vi.fn()} />);
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Demasiados intentos. Espera un minuto.');
  });

  it('shows a generic message for anything else', async () => {
    mockFetch(new TypeError('Failed to fetch'));
    render(<LoginForm onSignedIn={vi.fn()} />);
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo iniciar sesión. Intenta de nuevo.');
  });

  it('sends the cookie with the request', async () => {
    const fetchMock = mockFetch({ status: 200, body: { id: 'x', email: 'user@example.com' } });
    render(<LoginForm onSignedIn={vi.fn()} />);
    await submit();
    expect(fetchMock).toHaveBeenCalledWith(
      '/auth/login',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
  });
});
