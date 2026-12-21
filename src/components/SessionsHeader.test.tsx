import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { Training } from '@/api/training';
import { mockFetch } from '@/test/mock-fetch';
import { makeTraining } from '@/test/training';
import { hevyRow, makePage, watchRow } from '@/test/workouts';
import { SessionsHeader } from './SessionsHeader';

const synced = { status: 200, body: { mode: 'events', workoutsUpserted: 1, workoutsDeleted: 0, pages: 1 } };
const failed = (status: number, error: string) => ({ status, body: { error, message: '' } });
const onSynced = vi.fn(async () => {});
const button = () => screen.getByRole('button');

function show(hevy: Partial<Training['hevy']> = {}, sessions = makePage([hevyRow('A')])) {
  const { hevy: all } = makeTraining({ hevy });
  render(<SessionsHeader titleId="t" hevy={all} sessions={sessions} onSynced={onSynced} />, {
    wrapper: ({ children }) => <MemoryRouter initialEntries={['/entrenos?sesion=A&periodo=30d']}>{children}</MemoryRouter>,
  });
}

describe('SessionsHeader', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-15T18:00:00Z') });
    onSynced.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    [{}, 'Hevy, hace 2 horas'],
    [{ lastRunAt: null }, 'Hevy, sin sincronizar todavía'],
    [{ failing: true, lastRunAt: '2026-01-13T18:00:00.000Z' }, 'Hevy no sincroniza desde hace 2 días'],
    [{ failing: true, lastRunAt: null }, 'Hevy no ha podido sincronizar'],
  ])('with a key and %o says "%s"', (hevy, text) => {
    show(hevy);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(button()).toHaveTextContent('Sincronizar ahora');
  });

  it('without a key links to Ajustes, also when the last sync failed', () => {
    show({ connected: false, failing: true }, makePage([watchRow('w')]));
    expect(screen.getByRole('link', { name: 'Conectar Hevy' })).toHaveAttribute('href', '/ajustes?periodo=30d');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Solo entrenos del reloj')).toBeInTheDocument();
  });

  it.each([
    ['one is from Hevy', makePage([watchRow('w'), hevyRow('A')])],
    ['there are more pages', makePage([watchRow('w')], 'w')],
  ])('without a key does not say that all sessions are from the watch when %s', (_, sessions) => {
    show({ connected: false }, sessions);
    expect(screen.getByText('Hevy no está conectado')).toBeInTheDocument();
  });

  it('while it syncs says so, and a second tap sends nothing', async () => {
    let answer: (response: Response) => void;
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => (answer = resolve)));
    vi.stubGlobal('fetch', fetchMock);
    show();
    await userEvent.click(button());
    expect(button()).toHaveTextContent('Sincronizando');
    expect(button()).toHaveAttribute('aria-disabled', 'true');
    expect(button()).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Sincronizando con Hevy');
    await userEvent.click(button());
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/sync/hevy', expect.objectContaining({ method: 'POST', credentials: 'include' }));
    await act(async () => answer(new Response('{}')));
    expect(onSynced).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent('Hevy está al día');
    expect(button()).toHaveTextContent('Sincronizar ahora');
    expect(button()).toHaveFocus();
  });

  it.each([
    ['HEVY_UNAVAILABLE', failed(502, 'HEVY_UNAVAILABLE'), 'No se pudo sincronizar con HevyTus entrenos siguen como estaban. Intenta de nuevo en un momento.'],
    ['the network', new Error('offline'), 'No se pudo sincronizar con HevyTus entrenos siguen como estaban. Intenta de nuevo en un momento.'],
    ['SYNC_IN_PROGRESS', failed(409, 'SYNC_IN_PROGRESS'), 'Hevy ya se está sincronizandoIntenta de nuevo en un momento.'],
    ['INVALID_HEVY_KEY', failed(422, 'INVALID_HEVY_KEY'), 'Hevy no aceptó tu llaveCámbiala en Ajustes'],
    ['HEVY_NOT_CONFIGURED', failed(409, 'HEVY_NOT_CONFIGURED'), 'Hevy no está conectadoConéctalo en Ajustes'],
  ])('when it fails because of %s says what to do', async (_, answer, text) => {
    mockFetch(answer);
    show();
    await userEvent.click(button());
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(onSynced).not.toHaveBeenCalled();
    expect(screen.getByText('Hevy, hace 2 horas')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(button()).toHaveFocus();
  });

  it.each(['INVALID_HEVY_KEY', 'HEVY_NOT_CONFIGURED'])('%s links to Ajustes, with the period', async (code) => {
    mockFetch(failed(409, code));
    show();
    await userEvent.click(button());
    expect(await screen.findByRole('link', { name: /en Ajustes$/ })).toHaveAttribute('href', '/ajustes?periodo=30d');
  });

  it('if it syncs but the screen cannot be updated, says only that', async () => {
    mockFetch(synced);
    onSynced.mockRejectedValueOnce(new Error('offline'));
    show();
    await userEvent.click(button());
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo actualizar la pantallaHevy sí se sincronizó. Intenta de nuevo en un momento.');
    expect(screen.queryByText(/con Hevy/)).not.toBeInTheDocument();
  });

  it('trying again takes the error away', async () => {
    mockFetch(failed(502, 'HEVY_UNAVAILABLE'), synced);
    show();
    await userEvent.click(button());
    await screen.findByRole('alert');
    await userEvent.click(button());
    expect(await screen.findByText('Hevy está al día')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
