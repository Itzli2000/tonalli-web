import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from './routes';
import { emptyActivity } from './test/activity';
import { emptyBody, makeBody } from './test/body';
import { makeProgress } from './test/exercise';
import { emptyHome, makeHome } from './test/home';
import { emptyTraining, makeTraining } from './test/training';
import { makeReport } from './test/report';
import { hevyRow, makePage, makeWorkout } from './test/workouts';
import { mockWideScreen } from './test/wide-screen';

const ME = { id: '0b6c7c2e-0000-4000-8000-000000000001', email: 'user@example.com' };
const ANSWERS: Record<string, unknown> = {
  '/auth/me': ME,
  '/home': emptyHome,
  '/activity': emptyActivity,
  '/body': makeBody(),
  '/training': emptyTraining,
  '/workouts': { items: [], nextAfter: null },
  '/exercises/T-1': makeProgress(),
  '/health': { status: 'ok', db: 'up' },
  '/report': makeReport(),
  '/settings': { sleepGoalMin: 420, stepsGoal: 10000, weightLimitKg: null, theme: 'system', alertWeeks: 3 },
  '/settings/hevy': { configured: false, last4: null, hevyUsername: null },
};

function openAt(path: string, { signedIn = true, answers = ANSWERS } = {}) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url === '/auth/logout') return new Response(null, { status: 204 });
    if (url === '/auth/me' && !signedIn) return new Response('{}', { status: 401 });
    // The period of the query does not matter here: every period gets the same answer.
    return new Response(JSON.stringify(answers[url.split('?')[0]]), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return Object.assign(fetchMock, { router });
}
const heading = (name: string) => screen.findByRole('heading', { level: 1, name });

describe('routes', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
    mockWideScreen(false);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('opens the report without marking any section', async () => {
    openAt('/informe?de=actividad');
    await heading('Informe');
    expect(await screen.findByRole('table', { name: /^Cuerpo:/ })).toBeInTheDocument();
    expect(screen.getAllByRole('link').filter((link) => link.matches('[data-active=true], [aria-current=page]'))).toEqual([]);
  });

  it('goes from Inicio to Ajustes and back without checking the session again', async () => {
    const fetchMock = openAt('/');
    await heading('Inicio');
    await userEvent.click(screen.getByRole('link', { name: 'Ajustes' }));
    await heading('Ajustes');
    expect(await screen.findByLabelText('Límite de peso')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Tonalli' }));
    await heading('Inicio');
    expect(fetchMock.mock.calls.filter(([url]) => url === '/auth/me')).toHaveLength(1);
  });

  it('opens a section from its top', async () => {
    openAt('/');
    await heading('Inicio');
    vi.stubGlobal('scrollY', 300);
    await userEvent.click(screen.getByRole('link', { name: 'Ajustes' }));
    await heading('Ajustes');
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0);
  });

  it('opens /ajustes directly', async () => {
    openAt('/ajustes');
    expect(await heading('Ajustes')).toBeInTheDocument();
  });

  it('opens /actividad directly', async () => {
    openAt('/actividad');
    // The title of the loading state is another element, which goes away when the data arrives.
    await screen.findByText('Aún no hay datos');
    expect(await heading('Actividad')).toBeInTheDocument();
  });

  it('opens /cuerpo directly', async () => {
    openAt('/cuerpo');
    expect(await heading('Cuerpo')).toBeInTheDocument();
  });

  it('opens /entrenos directly', async () => {
    openAt('/entrenos');
    expect(await heading('Entrenos')).toBeInTheDocument();
  });

  it('opens an exercise directly', async () => {
    openAt('/entrenos/ejercicios/T-1');
    expect(await heading('Demo Press')).toBeInTheDocument();
  });

  it('goes from a session to an exercise, and back to the same session', async () => {
    openAt('/entrenos?sesion=B', {
      answers: {
        ...ANSWERS,
        '/workouts': makePage([hevyRow('A'), hevyRow('B')]),
        '/workouts/B': makeWorkout('B'),
        '/exercises/T-Press%20B': makeProgress({ title: 'Press B' }),
      },
    });
    await userEvent.click(await screen.findByRole('link', { name: /^Press B/ }));
    await heading('Press B');
    await userEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'Entrenos' }));
    expect(await screen.findByRole('button', { name: /^Sesión B/, expanded: true })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Sesión A/, expanded: false })).toBeInTheDocument();
  });

  it('goes from Inicio to Cuerpo', async () => {
    openAt('/');
    await heading('Inicio');
    await userEvent.click(screen.getByRole('link', { name: 'Cuerpo' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Peso' })).toBeInTheDocument();
    expect(await heading('Cuerpo')).toBeInTheDocument();
  });

  it('goes from Inicio to Entrenos', async () => {
    openAt('/');
    await heading('Inicio');
    await userEvent.click(screen.getByRole('link', { name: 'Entrenos' }));
    await screen.findByText('Aún no hay datos');
    expect(await heading('Entrenos')).toBeInTheDocument();
  });

  it('goes from Inicio to Actividad', async () => {
    openAt('/');
    await heading('Inicio');
    await userEvent.click(screen.getByRole('link', { name: 'Actividad' }));
    await screen.findByText('Aún no hay datos');
    expect(await heading('Actividad')).toBeInTheDocument();
  });

  it('a screen that breaks says so in Spanish, and the others still open', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    openAt('/actividad', { answers: { ...ANSWERS, '/activity': {} } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal');
    expect(screen.getByRole('button', { name: 'Recargar' })).toBeInTheDocument();
    expect(screen.queryByText(/Unexpected Application Error/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Inicio' }));
    expect(await heading('Inicio')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('sends an unknown address to Inicio', async () => {
    openAt('/no-existe');
    expect(await heading('Inicio')).toBeInTheDocument();
  });

  it('with a session shows one navigation, outside the main content', async () => {
    openAt('/');
    await heading('Inicio');
    expect(screen.getByRole('main')).not.toContainElement(screen.getByRole('navigation'));
    expect(screen.getAllByRole('link', { name: 'Ajustes' })).toHaveLength(1);
  });

  it('without a session shows only the login, on any address', async () => {
    openAt('/ajustes', { signedIn: false });
    expect(await heading('Inicia sesión')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Tu perfil/ })).not.toBeInTheDocument();
  });

  it.each([['a phone', false], ['a desktop', true]])('signs out from the profile menu on %s', async (_, wide) => {
    mockWideScreen(wide);
    openAt('/ajustes');
    await userEvent.click(await screen.findByRole('button', { name: `Tu perfil, ${ME.email}` }));
    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    expect(await heading('Inicia sesión')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});

describe('the period', () => {
  const PERIOD = 'periodo=30d&comparar=si';
  const sessions = {
    '/training': makeTraining(),
    '/workouts': makePage([hevyRow('A'), hevyRow('B')]),
    '/workouts/A': makeWorkout('A'),
    '/workouts/B': makeWorkout('B'),
    '/exercises/T-Press%20B': makeProgress({ title: 'Press B' }),
  };
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
    mockWideScreen(false);
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each<[screen: string, path: string, link: string, answers: Record<string, unknown>]>([
    ['Inicio without data', '/', 'Ir a Ajustes', {}],
    ['Inicio without a limit', '/', 'Pon tu límite de peso', { '/home': makeHome({ weightLimitKg: null }) }],
    ['Inicio with a source behind', '/', 'Hevy no se está sincronizando', { '/home': makeHome({ staleSources: [{ source: 'hevy', lastDataAt: null }] }) }],
    ['Cuerpo without data', '/cuerpo', 'Ir a Ajustes', { '/body': emptyBody }],
    ['Cuerpo without a limit', '/cuerpo', 'Pon tu límite de peso', { '/body': makeBody({ limitKg: null }) }],
    ['Actividad without data', '/actividad', 'Ir a Ajustes', {}],
    ['Entrenos without data', '/entrenos', 'Ir a Ajustes', {}],
    ['Entrenos without Hevy', '/entrenos', 'Conectar Hevy', { ...sessions, '/training': makeTraining({ hevy: { connected: false } }) }],
    ['an open session', '/entrenos', 'Press A', sessions],
    ['an exercise', '/entrenos/ejercicios/T-1', 'Entrenos', {}],
    ['Ajustes', '/ajustes', 'Tonalli', {}],
  ])('is in every link of %s', async (_, path, link, answers) => {
    openAt(`${path}?${PERIOD}`, { answers: { ...ANSWERS, ...answers } });
    expect((await screen.findAllByRole('link', { name: new RegExp(`^${link}`) })).length).toBeGreaterThan(0);
    // The wordmark and the five sections are among them.
    const links = screen.getAllByRole('link').map((item) => item.getAttribute('href')!);
    expect(links.length).toBeGreaterThanOrEqual(6);
    expect(links.filter((href) => !href.endsWith(PERIOD))).toEqual([]);
  });

  it.each([
    ['a phone', false, 'button'],
    ['a desktop', true, 'link'],
  ] as const)('on %s survives opening a session, an exercise and its way back', async (_, wide, control) => {
    mockWideScreen(wide);
    const { router } = openAt(`/entrenos?${PERIOD}`, { answers: { ...ANSWERS, ...sessions } });
    await userEvent.click(await screen.findByRole(control, { name: /^Sesión B/ }));
    expect(router.state.location.search).toBe(`?sesion=B&${PERIOD}`);
    await userEvent.click(await screen.findByRole('link', { name: /^Press B/ }));
    await heading('Press B');
    expect(router.state.location.search).toBe(`?sesion=B&${PERIOD}`);
    await userEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'Entrenos' }));
    await heading('Entrenos');
    expect(router.state.location).toMatchObject({ pathname: '/entrenos', search: `?sesion=B&${PERIOD}` });
  });

  it('passes through Inicio on the way from one section to another', async () => {
    const { router } = openAt(`/cuerpo?${PERIOD}`);
    for (const name of ['Inicio', 'Actividad']) {
      await userEvent.click(await screen.findByRole('link', { name }));
      await heading(name);
    }
    expect(router.state.location).toMatchObject({ pathname: '/actividad', search: `?${PERIOD}` });
  });
});
