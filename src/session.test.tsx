import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { SESSION_EXPIRED } from './api/http';
import { routes } from './routes';
import { makeBody } from './test/body';
import { emptyHome } from './test/home';
import { makeTraining } from './test/training';
import { hevyRow, makePage, makeWorkout } from './test/workouts';
import { mockWideScreen } from './test/wide-screen';

const ME = { id: '0b6c7c2e-0000-4000-8000-000000000001', email: 'user@example.com' };
const PASSWORD = 'correct horse battery';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const failed = (status: number, error: string) => json(status, { error, message: '' });

/** An API with a session that a test can end. `answers` can change at any time. */
function openAt(path: string, signedIn = true) {
  const api = {
    signedIn,
    answers: {
      '/home': emptyHome,
      '/body': makeBody(),
      '/training': makeTraining(),
      '/training?period=30d&compare=previous': makeTraining(),
      '/workouts': makePage([hevyRow('A'), hevyRow('B')], 'B'),
      '/workouts/A': makeWorkout('A'),
      '/workouts/B': makeWorkout('B'),
      '/health': { status: 'ok', db: 'up' },
      '/settings': { sleepGoalMin: 420, stepsGoal: 10000, weightLimitKg: null, theme: 'system', alertWeeks: 3 },
      '/settings/hevy': { configured: false, last4: null, hevyUsername: null },
    } as Record<string, unknown>,
  };
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/auth/login') {
      if (JSON.parse(String(init?.body)).password !== PASSWORD) return failed(401, 'INVALID_CREDENTIALS');
      api.signedIn = true;
      return json(200, ME);
    }
    if (url === '/auth/logout') {
      api.signedIn = false;
      return json(200, {});
    }
    if (url !== '/health' && !api.signedIn) return failed(401, 'UNAUTHENTICATED');
    if (url === '/auth/me') return json(200, ME);
    const answer = api.answers[url];
    if (answer instanceof Error) throw answer;
    return answer instanceof Response ? answer.clone() : json(200, answer);
  });
  vi.stubGlobal('fetch', fetchMock);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(<RouterProvider router={router} />);
  return { api, router, fetchMock, ...view };
}

const press = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));
const findLogin = () => screen.findByRole('heading', { level: 1, name: 'Inicia sesión' });

async function signIn(password = PASSWORD) {
  await userEvent.type(screen.getByLabelText('Correo'), ME.email);
  await userEvent.type(screen.getByLabelText('Contraseña'), password);
  await press('Entrar');
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  mockWideScreen(false);
});
afterEach(() => vi.unstubAllGlobals());

describe('a session that expires with the app open', () => {
  it('shows the login on going to another screen, and that screen after signing in', async () => {
    const { api, router } = openAt('/');
    await screen.findByText('Aún no hay datos');
    api.signedIn = false;
    await userEvent.click(screen.getByRole('link', { name: 'Cuerpo' }));
    await findLogin();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await signIn();
    expect(await screen.findByRole('heading', { level: 2, name: 'Peso' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/cuerpo');
  });

  it('shows the login on "Reintentar"', async () => {
    const { api } = openAt('/');
    api.answers['/home'] = failed(500, 'INTERNAL');
    await screen.findByText('No se pudo cargar tu resumen');
    api.signedIn = false;
    await press('Reintentar');
    await findLogin();
  });

  it('comes back to the same session of Entrenos, with fresh data', async () => {
    const { api, router } = openAt('/entrenos?sesion=B');
    await screen.findByRole('button', { name: /^Sesión B/, expanded: true });
    api.signedIn = false;
    await press('Ver más');
    await findLogin();

    api.answers['/workouts'] = makePage([hevyRow('new'), hevyRow('A'), hevyRow('B')]);
    await signIn();
    expect(await screen.findByRole('button', { name: /^Sesión new/, expanded: false })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Sesión B/, expanded: true })).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: '/entrenos', search: '?sesion=B' });
  });

  it('comes back to the same period', async () => {
    const { api, router } = openAt('/entrenos?periodo=30d&comparar=si');
    await screen.findByRole('button', { name: 'Ver más' });
    api.signedIn = false;
    await press('Ver más');
    await findLogin();
    await signIn();
    expect(await screen.findByRole('button', { name: 'Ver más' })).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: '/entrenos', search: '?periodo=30d&comparar=si' });
  });

  it('shows the login on "Sincronizar ahora"', async () => {
    const { api } = openAt('/entrenos');
    await screen.findByRole('button', { name: 'Sincronizar ahora' });
    api.signedIn = false;
    await press('Sincronizar ahora');
    await findLogin();
  });

  it('shows the login on saving the goals', async () => {
    const { api } = openAt('/ajustes');
    await userEvent.type(await screen.findByLabelText('Límite de peso'), '90');
    api.signedIn = false;
    await userEvent.click(within(screen.getByRole('region', { name: 'Metas' })).getByRole('button', { name: 'Guardar' }));
    await findLogin();
  });

  it('puts the focus on the title of the login', async () => {
    const { api } = openAt('/entrenos');
    await screen.findByRole('button', { name: 'Ver más' });
    api.signedIn = false;
    await press('Ver más');
    expect(await findLogin()).toHaveFocus();
  });

  it('a second call that fails leaves the login as it was', async () => {
    const { api } = openAt('/entrenos');
    await screen.findByRole('button', { name: 'Ver más' });
    api.signedIn = false;
    await press('Ver más');
    await findLogin();
    await userEvent.type(screen.getByLabelText('Correo'), ME.email);
    act(() => void window.dispatchEvent(new Event(SESSION_EXPIRED)));
    expect(screen.getAllByRole('button', { name: 'Entrar' })).toHaveLength(1);
    expect(screen.getByLabelText('Correo')).toHaveValue(ME.email);
    expect(screen.getByLabelText('Correo')).toHaveFocus();
  });

  it('wrong credentials keep their message', async () => {
    const { api } = openAt('/');
    await screen.findByText('Aún no hay datos');
    api.signedIn = false;
    await userEvent.click(screen.getByRole('link', { name: 'Cuerpo' }));
    await findLogin();
    await signIn('not the right one');
    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos');
  });

  it.each([
    ['a server error', failed(500, 'INTERNAL')],
    ['a network failure', new TypeError('Failed to fetch')],
  ])('%s is not an expired session', async (_, answer) => {
    const { api } = openAt('/');
    await screen.findByText('Aún no hay datos');
    api.answers['/body'] = answer;
    await userEvent.click(screen.getByRole('link', { name: 'Cuerpo' }));
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.getByRole('navigation')).toBeInTheDocument();
  });

  it('without a session from the start, checks it only once', async () => {
    const { fetchMock } = openAt('/', false);
    await findLogin();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stops listening when the app goes away', async () => {
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const { unmount } = openAt('/');
    await screen.findByText('Aún no hay datos');
    unmount();
    const listeners = (spy: typeof added | typeof removed) =>
      spy.mock.calls.filter(([type]) => type === SESSION_EXPIRED).map(([, listener]) => listener);
    expect(listeners(added)).toHaveLength(1);
    expect(listeners(removed)).toEqual(listeners(added));
    vi.restoreAllMocks();
  });
});

describe('signing out', () => {
  it('opens Inicio after signing in again, and not the screen of the button', async () => {
    const { router } = openAt('/ajustes?periodo=30d&comparar=si');
    await press(`Tu perfil, ${ME.email}`);
    await press('Cerrar sesión');
    await findLogin();
    await signIn();
    expect(await screen.findByText('Aún no hay datos')).toBeInTheDocument();
    // Nor its period: the next visit starts with the defaults.
    expect(router.state.location).toMatchObject({ pathname: '/', search: '' });
  });
});
