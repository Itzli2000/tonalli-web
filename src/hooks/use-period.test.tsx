import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Link, RouterProvider, ScrollRestoration } from 'react-router';
import { useKeepPeriod, usePeriod } from './use-period';

function Screen() {
  const [{ option, compare }, setPeriod] = usePeriod();
  return (
    <>
      <p>{`${option}, ${compare}`}</p>
      <button onClick={() => setPeriod({ option: 'anio', compare: true })}>Año</button>
      <button onClick={() => setPeriod({ option: '90d', compare: false })}>90 d</button>
      <ScrollRestoration />
    </>
  );
}

/** Opens the screen after another one, to see where "back" goes. */
function openAt(address: string) {
  const router = createMemoryRouter([{ path: '/', element: <p>Antes</p> }, { path: '/cuerpo', element: <Screen /> }], {
    initialEntries: ['/', address],
  });
  const visited: string[] = [];
  router.subscribe(({ location }) => visited.push(location.search));
  render(<RouterProvider router={router} />);
  return { router, visited };
}

describe('usePeriod', () => {
  beforeEach(() => void vi.stubGlobal('scrollTo', vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it('reads the period of the address', () => {
    openAt('/cuerpo?periodo=30d&comparar=si');
    expect(screen.getByText('30d, true')).toBeInTheDocument();
  });

  it('changes it without a new entry, and keeps the scroll and the open session', async () => {
    const { router } = openAt('/cuerpo?sesion=A&periodo=30d');
    vi.mocked(window.scrollTo).mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'Año' }));
    expect(screen.getByText('anio, true')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?sesion=A&periodo=anio&comparar=si');
    expect(window.scrollTo).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: '90 d' }));
    expect(router.state.location.search).toBe('?sesion=A');
    await act(() => router.navigate(-1));
    expect(screen.getByText('Antes')).toBeInTheDocument();
  });

  it.each([
    ['?periodo=nunca', ''],
    ['?comparar=no', ''],
    ['?desde=2026-01-05&hasta=2026-02-01', ''],
    ['?periodo=90d', ''],
    ['?periodo=30d&comparar=no&sesion=A', '?periodo=30d&sesion=A'],
  ])('corrects %s without a new entry', async (wrong, right) => {
    const { router, visited } = openAt(`/cuerpo${wrong}`);
    expect(router.state.location.search).toBe(right);
    expect(visited).toEqual([right]);
    await act(() => router.navigate(-1));
    expect(screen.getByText('Antes')).toBeInTheDocument();
  });

  it.each(['', '?periodo=30d&sesion=A', '?sesion=A&comparar=si', '?sesion=a%20b'])('leaves "%s" as it is', (search) => {
    expect(openAt(`/cuerpo${search}`).visited).toEqual([]);
  });
});

describe('useKeepPeriod', () => {
  function Links() {
    const keep = useKeepPeriod();
    return (
      <>
        <Link to={keep('/ajustes')}>Ajustes</Link>
        <Link to={keep('/entrenos', { sesion: 'B' })}>Sesión</Link>
      </>
    );
  }

  it('builds a link with the period of the address, and only what it is given', () => {
    const router = createMemoryRouter([{ path: '*', element: <Links /> }], { initialEntries: ['/entrenos?sesion=A&periodo=todo'] });
    render(<RouterProvider router={router} />);
    expect(screen.getByRole('link', { name: 'Ajustes' })).toHaveAttribute('href', '/ajustes?periodo=todo');
    expect(screen.getByRole('link', { name: 'Sesión' })).toHaveAttribute('href', '/entrenos?sesion=B&periodo=todo');
  });
});
