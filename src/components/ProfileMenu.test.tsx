import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { SESSION_EXPIRED } from '@/api/http';
import { mockFetch } from '@/test/mock-fetch';
import { mockWideScreen } from '@/test/wide-screen';
import { AuthGate } from './AuthGate';
import { ProfileMenu } from './ProfileMenu';

vi.mock('@/theme/theme', () => ({ syncTheme: vi.fn(async () => {}) }));

const ME = { id: '0b6c7c2e-0000-4000-8000-000000000001', email: 'user@example.com' };

function openApp() {
  const router = createMemoryRouter([{ path: '*', element: <AuthGate><ProfileMenu /></AuthGate> }]);
  render(<RouterProvider router={router} />);
  return router;
}
const findProfile = () => screen.findByRole('button', { name: 'Tu perfil, user@example.com' });
const openMenu = async () => {
  await userEvent.click(await findProfile());
  return within(screen.getByRole('dialog', { name: 'Tu perfil' }));
};

describe.each([
  ['a popover on a desktop', true, 'popover-content'],
  ['a sheet on a phone', false, 'sheet-content'],
])('ProfileMenu as %s', (_, wide, slot) => {
  let screenSize: ReturnType<typeof mockWideScreen>;
  beforeEach(() => {
    screenSize = mockWideScreen(wide);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('has a button called "Tu perfil" plus the email, with its first letter in upper case', async () => {
    mockFetch({ status: 200, body: ME });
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
    mockFetch({ status: 200, body: ME });
    openApp();
    const menu = await openMenu();
    expect(menu.getByText(ME.email)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveAttribute('data-slot', slot);
    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('closes with Escape, and the focus goes back to the button', async () => {
    mockFetch({ status: 200, body: ME });
    openApp();
    await openMenu();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await vi.waitFor(async () => expect(await findProfile()).toHaveFocus());
  });

  it('closes with a tap outside, and the focus goes back to the button', async () => {
    mockFetch({ status: 200, body: ME });
    openApp();
    await openMenu();
    // The sheet turns off the pointer in the rest of the page.
    await userEvent.setup({ pointerEventsCheck: 0 }).click(document.body);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await vi.waitFor(async () => expect(await findProfile()).toHaveFocus());
  });

  it('closes on a change of screen, and stays closed on coming back', async () => {
    mockFetch({ status: 200, body: ME });
    const router = openApp();
    await openMenu();
    await act(() => router.navigate('/cuerpo'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await vi.waitFor(async () => expect(await findProfile()).toHaveFocus());
    await act(() => router.navigate(-1));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes when the screen crosses lg, and the page can scroll', async () => {
    mockFetch({ status: 200, body: ME });
    openApp();
    await openMenu();
    screenSize.change(!wide);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await findProfile()).toBeInTheDocument();
    expect(document.body).not.toHaveAttribute('data-scroll-locked');
    expect(document.body.style.pointerEvents).not.toBe('none');
  });

  it('"Cerrar sesión" ends the session and opens the login', async () => {
    const fetchMock = mockFetch({ status: 200, body: ME }, { status: 204 });
    openApp();
    const menu = await openMenu();
    await userEvent.click(menu.getByRole('button', { name: 'Cerrar sesión' }));
    expect(await screen.findByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(expect.stringMatching(/\/auth\/logout$/), expect.objectContaining({ method: 'POST' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('when the session expires with the menu open, only the login is left', async () => {
    mockFetch({ status: 200, body: ME });
    openApp();
    await openMenu();
    act(() => void window.dispatchEvent(new Event(SESSION_EXPIRED)));
    const title = await screen.findByRole('heading', { name: 'Inicia sesión' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Tu perfil/ })).not.toBeInTheDocument();
    expect(document.body).not.toHaveAttribute('data-scroll-locked');
    // Radix gives the focus back in a later task: it must not take it from the login.
    await act(() => new Promise((done) => setTimeout(done, 20)));
    expect(title).toHaveFocus();
  });
});
