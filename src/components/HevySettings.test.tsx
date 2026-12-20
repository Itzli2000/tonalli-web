import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockFetch } from '../test/mock-fetch';
import { HevySettings } from './HevySettings';

// Made-up values: not a real key or account.
const notConfigured = { configured: false, last4: null, hevyUsername: null };
const configured = { configured: true, last4: 'c0de', hevyUsername: 'atleta-demo' };
const fakeKey = 'not-a-real-hevy-key-c0de';

async function connect() {
  await userEvent.type(await screen.findByLabelText('API key de Hevy'), fakeKey);
  await userEvent.click(screen.getByRole('button', { name: 'Conectar' }));
}

describe('HevySettings', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows "Hevy no está conectado" and a password-type field when not configured', async () => {
    mockFetch({ status: 200, body: notConfigured });
    render(<HevySettings />);
    expect(await screen.findByText('Hevy no está conectado')).toBeInTheDocument();
    const field = screen.getByLabelText('API key de Hevy');
    expect(field).toHaveAttribute('type', 'password');
    expect(field).toHaveAttribute('autocomplete', 'off');
  });

  it('after connecting shows who is connected and hides the field', async () => {
    const fetchMock = mockFetch({ status: 200, body: notConfigured }, { status: 200, body: configured });
    render(<HevySettings />);
    await connect();
    expect(await screen.findByText('Conectado como atleta-demo')).toBeInTheDocument();
    expect(screen.getByText('Llave termina en c0de')).toBeInTheDocument();
    expect(screen.queryByLabelText('API key de Hevy')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/settings/hevy',
      expect.objectContaining({ method: 'PUT', credentials: 'include', body: JSON.stringify({ apiKey: fakeKey }) }),
    );
  });

  it('shows "La llave no es válida" on INVALID_HEVY_KEY', async () => {
    mockFetch(
      { status: 200, body: notConfigured },
      { status: 422, body: { error: 'INVALID_HEVY_KEY', message: 'Hevy rejected the key' } },
    );
    render(<HevySettings />);
    await connect();
    expect(await screen.findByRole('alert')).toHaveTextContent('La llave no es válida');
  });

  it('shows "Hevy no responde, intenta más tarde" on HEVY_UNAVAILABLE', async () => {
    mockFetch(
      { status: 200, body: notConfigured },
      { status: 502, body: { error: 'HEVY_UNAVAILABLE', message: 'Hevy did not answer' } },
    );
    render(<HevySettings />);
    await connect();
    expect(await screen.findByRole('alert')).toHaveTextContent('Hevy no responde, intenta más tarde');
  });

  it('"Cambiar llave" shows the field, and saving replaces the key', async () => {
    mockFetch({ status: 200, body: configured }, { status: 200, body: { ...configured, last4: 'beef' } });
    render(<HevySettings />);
    await userEvent.click(await screen.findByRole('button', { name: 'Cambiar llave' }));
    await userEvent.type(screen.getByLabelText('API key de Hevy'), 'another-made-up-key-beef');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Llave termina en beef')).toBeInTheDocument();
    expect(screen.queryByLabelText('API key de Hevy')).not.toBeInTheDocument();
  });

  it('"Cancelar" while changing the key hides the field again', async () => {
    const fetchMock = mockFetch({ status: 200, body: configured });
    render(<HevySettings />);
    await userEvent.click(await screen.findByRole('button', { name: 'Cambiar llave' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByLabelText('API key de Hevy')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('"Quitar" asks for confirmation, then calls DELETE', async () => {
    const fetchMock = mockFetch({ status: 200, body: configured }, { status: 204 });
    render(<HevySettings />);
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('¿Quitar la llave de Hevy?');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Sí, quitar' }));
    expect(await screen.findByText('Hevy no está conectado')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/settings/hevy',
      expect.objectContaining({ method: 'DELETE', credentials: 'include' }),
    );
  });

  it('"Cancelar" in the confirmation keeps the key', async () => {
    const fetchMock = mockFetch({ status: 200, body: configured });
    render(<HevySettings />);
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(screen.getByText('Conectado como atleta-demo')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
