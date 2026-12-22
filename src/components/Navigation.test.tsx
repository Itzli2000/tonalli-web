import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { mockWideScreen } from '@/test/wide-screen';
import { Navigation } from './Navigation';

vi.mock('./AuthGate', () => ({ useMe: () => ({ email: 'user@example.com' }), useSignOut: () => () => {} }));

function openAt(path: string) {
  const router = createMemoryRouter([{ path: '*', element: <Navigation /> }], { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return within(screen.getByRole('navigation', { name: 'Secciones' }));
}

describe.each([
  ['bottom bar', false],
  ['sidebar', true],
])('Navigation as a %s', (_, wide) => {
  let screenSize: ReturnType<typeof mockWideScreen>;
  beforeEach(() => {
    screenSize = mockWideScreen(wide);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'startViewTransition');
  });

  it('lists the five sections in order, with nothing else', () => {
    const items = openAt('/').getAllByRole('listitem').map((item) => item.textContent);
    expect(items).toEqual(['Inicio', 'Cuerpo', 'Actividad', 'Entrenos', 'Ajustes']);
  });

  it.each([
    ['/', 'Inicio', 'Ajustes'],
    ['/cuerpo', 'Cuerpo', 'Inicio'],
    ['/actividad', 'Actividad', 'Cuerpo'],
    ['/entrenos', 'Entrenos', 'Actividad'],
    ['/entrenos?sesion=A', 'Entrenos', 'Actividad'],
    ['/entrenos/ejercicios/T-1?sesion=A', 'Entrenos', 'Inicio'],
    ['/ajustes', 'Ajustes', 'Entrenos'],
  ])('at %s marks only %s as the current page', (path, current, other) => {
    const nav = openAt(path);
    expect(nav.getByRole('link', { name: current })).toHaveAttribute('aria-current', 'page');
    expect(nav.getByRole('link', { name: other })).not.toHaveAttribute('aria-current');
  });

  it('looks marked also inside one of its screens', () => {
    const marked = openAt('/entrenos/ejercicios/T-1').getAllByRole('link').filter((link) => link.matches('[data-active=true], [aria-current=page]'));
    expect(marked.map((link) => [link.textContent, link.dataset.active])).toEqual([['Entrenos', wide ? 'true' : undefined]]);
  });

  it('the profile and every section take the keyboard focus, in the order of the screen', async () => {
    const nav = openAt('/');
    const profile = screen.getByRole('button', { name: /^Tu perfil/ });
    await userEvent.tab();
    if (!wide) {
      expect(profile).toHaveFocus();
      await userEvent.tab();
    }
    for (const name of ['Inicio', 'Cuerpo', 'Actividad', 'Entrenos', 'Ajustes']) {
      expect(nav.getByRole('link', { name })).toHaveFocus();
      await userEvent.tab();
    }
    if (wide) {
      expect(profile).toHaveFocus();
      await userEvent.tab();
    }
    expect(document.body).toHaveFocus();
  });

  it('changes section inside a view transition', async () => {
    const startViewTransition = vi.fn((update: () => unknown) => {
      const finished = Promise.resolve(update());
      return { finished, ready: finished, updateCallbackDone: finished, skipTransition: vi.fn() };
    });
    Object.assign(document, { startViewTransition });
    const nav = openAt('/');
    await userEvent.click(nav.getByRole('link', { name: 'Actividad' }));
    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(await nav.findByRole('link', { name: 'Actividad', current: 'page' })).toBeInTheDocument();
  });

  it('changes section where view transitions do not exist', async () => {
    const nav = openAt('/');
    await userEvent.click(nav.getByRole('link', { name: 'Ajustes' }));
    expect(await nav.findByRole('link', { name: 'Ajustes', current: 'page' })).toBeInTheDocument();
  });

  it('is only one navigation, also after the screen changes size', () => {
    openAt('/');
    const slot = () => screen.getByRole('link', { name: 'Inicio' }).getAttribute('data-slot');
    expect(slot()).toBe(wide ? 'sidebar-menu-button' : 'button');
    screenSize.change(!wide);
    expect(slot()).toBe(wide ? 'button' : 'sidebar-menu-button');
    expect(screen.getAllByRole('navigation')).toHaveLength(1);
  });

  it('leaves Ctrl+B to the browser and stores nothing', async () => {
    openAt('/');
    const event = new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, cancelable: true, bubbles: true });
    document.body.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(document.cookie).not.toContain('sidebar_state');
  });
});
