import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { SESSION_EXPIRED } from '@/api/http';
import { makeDataSummary } from '@/test/data-summary';
import { mockFetch, mockRoutes } from '@/test/mock-fetch';
import { mockWideScreen } from '@/test/wide-screen';
import { startTheme } from '@/theme/theme';
import { AuthGate } from './AuthGate';
import { ProfileMenu } from './ProfileMenu';

// Without the theme of the API: here it is only the one that is chosen.
vi.mock('@/theme/theme', async (original) => ({ ...(await original<typeof import('@/theme/theme')>()), syncTheme: vi.fn(async () => {}) }));

const ME = { id: '0b6c7c2e-0000-4000-8000-000000000001', email: 'user@example.com' };
const SIGNED_IN = { '/auth/me': { status: 200, body: ME }, '/data': { status: 200, body: makeDataSummary({ firstDay: '2025-10-06' }) } };
const FAILED = { status: 500, body: { error: 'INTERNAL', message: '' } };

function openApp(address = '/') {
  const router = createMemoryRouter([{ path: '*', element: <AuthGate><ProfileMenu /></AuthGate> }], { initialEntries: [address] });
  render(<RouterProvider router={router} />);
  return router;
}
const findProfile = () => screen.findByRole('button', { name: 'Tu perfil, user@example.com' });
const openMenu = async () => {
  await userEvent.click(await findProfile());
  return within(screen.getByRole('dialog', { name: 'Tu perfil' }));
};
const asked = (fetchMock: ReturnType<typeof mockRoutes>) => fetchMock.mock.calls.filter(([url]) => url === '/data').length;
/** Only the login: nothing of the menu, and the page can scroll. */
async function expectOnlyLogin() {
  const title = await screen.findByRole('heading', { name: 'Inicia sesión' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(document.querySelector('[data-slot=sheet-overlay]')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Tu perfil/ })).not.toBeInTheDocument();
  expect(document.body).not.toHaveAttribute('data-scroll-locked');
  expect(document.body.style.pointerEvents).not.toBe('none');
  // Radix gives the focus back in a later task: it must not take it from the login.
  await act(() => new Promise((done) => setTimeout(done, 20)));
  expect(title).toHaveFocus();
}

describe.each([
  ['a popover on a desktop', true, 'popover-content'],
  ['a sheet on a phone', false, 'sheet-content'],
])('ProfileMenu as %s', (_, wide, slot) => {
  let screenSize: ReturnType<typeof mockWideScreen>;
  beforeEach(() => {
    screenSize = mockWideScreen(wide);
    localStorage.clear();
    // Reads the empty copy: back to "Sistema".
    startTheme()();
    document.documentElement.className = '';
  });
  afterEach(() => vi.unstubAllGlobals());

  it('has a button called "Tu perfil" plus the email, with its first letter in upper case', async () => {
    mockRoutes(SIGNED_IN);
    openApp();
    const button = await findProfile();
    expect(within(button).getByText('U')).toBeInTheDocument();
    expect(within(button).queryByText(ME.email) !== null).toBe(wide);
  });

  it('has no button without a session', async () => {
    mockFetch({ status: 401, body: { error: 'UNAUTHENTICATED', message: '' } });
    openApp();
    await screen.findByRole('button', { name: 'Entrar' });
    expect(screen.queryByRole('button', { name: /^Tu perfil/ })).not.toBeInTheDocument();
  });

  it('opens with the email, and with the focus on the menu and not on "Cerrar sesión"', async () => {
    mockRoutes(SIGNED_IN);
    openApp();
    const menu = await openMenu();
    expect(menu.getByText(ME.email)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveAttribute('data-slot', slot);
    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('closes with Escape, and the focus goes back to the button', async () => {
    mockRoutes(SIGNED_IN);
    openApp();
    await openMenu();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await vi.waitFor(async () => expect(await findProfile()).toHaveFocus());
  });

  it('closes with a tap outside, and the focus goes back to the button', async () => {
    mockRoutes(SIGNED_IN);
    openApp();
    await openMenu();
    // The sheet turns off the pointer in the rest of the page.
    await userEvent.setup({ pointerEventsCheck: 0 }).click(document.body);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await vi.waitFor(async () => expect(await findProfile()).toHaveFocus());
  });

  it('closes on a change of screen, and stays closed on coming back', async () => {
    mockRoutes(SIGNED_IN);
    const router = openApp();
    await openMenu();
    await act(() => router.navigate('/cuerpo'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await vi.waitFor(async () => expect(await findProfile()).toHaveFocus());
    await act(() => router.navigate(-1));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes when the screen crosses lg, and the page can scroll', async () => {
    mockRoutes(SIGNED_IN);
    openApp();
    await openMenu();
    screenSize.change(!wide);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await findProfile()).toBeInTheDocument();
    expect(document.body).not.toHaveAttribute('data-scroll-locked');
    expect(document.body.style.pointerEvents).not.toBe('none');
  });

  it('"Cerrar sesión" ends the session and opens the login', async () => {
    const fetchMock = mockRoutes({ ...SIGNED_IN, '/auth/logout': { status: 200 } });
    openApp();
    const menu = await openMenu();
    await userEvent.click(menu.getByRole('button', { name: 'Cerrar sesión' }));
    await expectOnlyLogin();
    expect(fetchMock).toHaveBeenLastCalledWith('/auth/logout', expect.objectContaining({ method: 'POST' }));
  });

  it('when the session expires with the menu open, only the login is left', async () => {
    mockRoutes(SIGNED_IN);
    openApp();
    await openMenu();
    act(() => void window.dispatchEvent(new Event(SESSION_EXPIRED)));
    await expectOnlyLogin();
  });

  it('when the session expired and the summary finds out, only the login is left', async () => {
    let answer: (res: Response) => void = () => {};
    const fetchMock = mockRoutes(SIGNED_IN);
    openApp();
    await findProfile();
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    await openMenu();
    await act(async () => answer(new Response(JSON.stringify({ error: 'UNAUTHENTICATED', message: '' }), { status: 401 })));
    await expectOnlyLogin();
  });

  it('asks for the summary each time it opens, and not before', async () => {
    const fetchMock = mockRoutes(SIGNED_IN);
    openApp();
    await findProfile();
    expect(asked(fetchMock)).toBe(0);
    await openMenu();
    expect(asked(fetchMock)).toBe(1);
    await userEvent.keyboard('{Escape}');
    expect(asked(fetchMock)).toBe(1);
    const menu = await openMenu();
    expect(asked(fetchMock)).toBe(2);
    expect(await menu.findAllByRole('listitem')).toHaveLength(3);
  });

  it('forgets the late answer of a menu that was closed', async () => {
    const answers: ((res: Response) => void)[] = [];
    const fetchMock = mockRoutes(SIGNED_IN);
    openApp();
    await findProfile();
    fetchMock.mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
    await openMenu();
    await userEvent.keyboard('{Escape}');
    const menu = await openMenu();
    const answerWith = (index: number, firstDay: string) =>
      act(async () => answers[index](new Response(JSON.stringify(makeDataSummary({ firstDay })), { status: 200 })));
    await answerWith(0, '2024-02-01');
    expect(menu.getByRole('status', { name: 'Cargando tus datos' })).toBeInTheDocument();
    expect(menu.queryByText(/^Datos desde/)).not.toBeInTheDocument();
    await answerWith(1, '2025-10-06');
    expect(menu.getByText('Datos desde el 6 de octubre de 2025')).toBeInTheDocument();
  });

  it('without any data there is no "Datos desde"', async () => {
    const sources = makeDataSummary().sources.map(({ source }) => ({ source, count: 0, firstDay: null, lastDay: null }));
    mockRoutes({ ...SIGNED_IN, '/data': { status: 200, body: { firstDay: null, sources } } });
    openApp();
    const menu = await openMenu();
    expect(await menu.findAllByText('Aún no hay datos')).toHaveLength(3);
    expect(menu.queryByText(/^Datos desde/)).not.toBeInTheDocument();
  });

  it('if the summary fails, "Reintentar" asks again and the focus stays in the menu', async () => {
    const fetchMock = mockRoutes({ ...SIGNED_IN, '/data': [FAILED, SIGNED_IN['/data']] });
    openApp();
    const menu = await openMenu();
    expect(await menu.findByRole('alert')).toHaveTextContent('No se pudieron cargar tus datos');
    expect(menu.queryByText(/^Datos desde/)).not.toBeInTheDocument();
    await userEvent.click(menu.getByRole('button', { name: 'Reintentar' }));
    expect(screen.getByRole('dialog')).toHaveFocus();
    expect(await menu.findByText('Datos desde el 6 de octubre de 2025')).toBeInTheDocument();
    expect(menu.queryByRole('alert')).not.toBeInTheDocument();
    expect(asked(fetchMock)).toBe(2);
  });

  it('if the summary fails, "Cerrar sesión" works', async () => {
    mockRoutes({ ...SIGNED_IN, '/data': FAILED, '/auth/logout': { status: 200 } });
    openApp();
    const menu = await openMenu();
    await menu.findByRole('alert');
    await userEvent.click(menu.getByRole('button', { name: 'Cerrar sesión' }));
    await expectOnlyLogin();
  });

  it.each([
    ['is ready', SIGNED_IN['/data'], () => screen.findByText(/^Datos desde/)],
    ['loads', 'never', () => screen.findByRole('status', { name: 'Cargando tus datos' })],
    ['failed', FAILED, () => screen.findByRole('alert')],
  ] as const)('when the summary %s, choosing "Oscuro" adds the class dark and leaves the menu open', async (_, data, shown) => {
    const answers = { ...SIGNED_IN, '/settings': { status: 200, body: {} } };
    const fetchMock = mockRoutes(data === 'never' ? answers : { ...answers, '/data': data });
    openApp();
    await findProfile();
    if (data === 'never') fetchMock.mockImplementationOnce(() => new Promise(() => {}));
    const menu = await openMenu();
    await shown();
    await userEvent.click(menu.getByRole('radio', { name: 'Oscuro' }));
    expect(document.documentElement).toHaveClass('dark');
    expect(menu.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
    expect(screen.getByRole('dialog', { name: 'Tu perfil' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith('/settings', expect.objectContaining({ method: 'PUT' }));
  });

  it.each(['/cuerpo', '/ajustes'])('the link to Ajustes keeps the period and closes the menu, from %s', async (from) => {
    mockRoutes(SIGNED_IN);
    const router = openApp(`${from}?periodo=anio&sesion=1`);
    const menu = await openMenu();
    await userEvent.click(menu.getByRole('link', { name: 'Administrar o borrar en Ajustes' }));
    expect(router.state.location).toMatchObject({ pathname: '/ajustes', search: '?periodo=anio' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('the sheet', () => {
  beforeEach(() => void mockWideScreen(false));
  afterEach(() => vi.unstubAllGlobals());

  it('has a hidden "Cerrar" for a screen reader, which the keyboard skips', async () => {
    mockRoutes(SIGNED_IN);
    openApp();
    const close = (await openMenu()).getByRole('button', { name: 'Cerrar' });
    expect(close).toHaveClass('sr-only');
    expect(close).toHaveAttribute('tabindex', '-1');
    await userEvent.click(close);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await vi.waitFor(async () => expect(await findProfile()).toHaveFocus());
  });
});
