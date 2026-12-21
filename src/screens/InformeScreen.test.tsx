import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { Report } from '@/api/report';
import { comparedMetric, emptyReport, makeReport, notComparedMetric } from '../test/report';
import { mockFetch } from '../test/mock-fetch';
import { InformeScreen } from './InformeScreen';

function open(address = '/informe') {
  const router = createMemoryRouter([{ path: '/informe', element: <InformeScreen /> }, { path: '*', element: <p>Otra</p> }], { initialEntries: [address] });
  render(<RouterProvider router={router} />);
  return router;
}
async function show(report: Report, address?: string) {
  const fetchMock = mockFetch({ status: 200, body: report });
  const router = open(address);
  await screen.findByRole('table');
  return { fetchMock, router };
}
const row = (name: string) => screen.getByRole('rowheader', { name: new RegExp(`^${name}`) }).closest('tr')!;
const figures = (name: string) => within(row(name)).getAllByRole('cell').map((cell) => cell.textContent);

describe('InformeScreen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks the report of the period of the address, without "Comparar"', async () => {
    const { fetchMock } = await show(makeReport(), '/informe?periodo=30d&comparar=si');
    expect(fetchMock).toHaveBeenCalledWith('/report?period=30d', expect.objectContaining({ credentials: 'include' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Informe' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '30 días' })).toBeChecked();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('shows the 10 rows in their four groups, with their units', async () => {
    await show(makeReport());
    const groups = screen.getAllByRole('rowheader').filter((cell) => cell.getAttribute('scope') === 'rowgroup');
    expect(groups.map((group) => group.textContent)).toEqual(['Cuerpo', 'Actividad', 'Condición física', 'Entrenos por semana']);
    expect(figures('Peso')).toEqual(['82.3 kg', '80.9 kg', '−1.4 kg']);
    expect(figures('Grasa corporal')).toEqual(['21.9 %', '20.5 %', '−1.4 puntos']);
    expect(figures('Pasos al día')).toEqual(['9,450', '10,210', '+760']);
    expect(figures('Gasto diario')).toEqual(['2,410 kcal', '2,440 kcal', '+30 kcal']);
    expect(figures('Sueño')).toEqual(['6 h 39 min', '6 h 52 min', '+13 min']);
    expect(figures('VO2max')).toEqual(['41.2', '42.3', '+1.1']);
    expect(figures('FC en reposo')).toEqual(['59 lpm', '57 lpm', '−2 lpm']);
    expect(figures('HRV \\(SDNN\\)')).toEqual(['47 ms', '49 ms', '+2 ms']);
    expect(figures('Sesiones de fuerza')).toEqual(['2.4', '3.2', '+0.8']);
    expect(figures('Series')).toEqual(['38', '41', '+3']);
    expect(screen.getByText('Promedios de cada periodo. El cambio de la grasa va en puntos porcentuales.')).toBeInTheDocument();
  });

  it('a row without enough data says so, and the others compare', async () => {
    await show(makeReport({ metrics: { vo2max: notComparedMetric('vo2max') } }));
    expect(figures('VO2max')).toEqual(['Sin datos para comparar']);
    expect(figures('FC en reposo')).toHaveLength(3);
  });

  it('says the two ranges in one line', async () => {
    await show(makeReport());
    expect(screen.getByText(/^Antes: 22 jun al 20 sep\./).closest('p')!.textContent).toBe('Antes: 22 jun al 20 sep. Ahora: 21 sep al 20 dic.');
  });

  it('in Año a row with other weeks says them under its name', async () => {
    await show(
      makeReport({
        kind: 'first_last',
        metrics: { bodyFat: { ...comparedMetric('bodyFat', 26, 23.8), beforeRange: { from: '2026-02-02', to: '2026-02-08' }, nowRange: { from: '2026-12-14', to: '2026-12-20' } } },
      }),
      '/informe?periodo=anio',
    );
    expect(within(row('Grasa corporal')).getByRole('rowheader')).toHaveTextContent('Grasa corporal2 al 8 feb contra 14 al 20 dic');
    expect(within(row('Peso')).getByRole('rowheader')).toHaveTextContent(/^Peso$/);
    expect(screen.getByText(/^Cada cifra es de una sola semana\./)).toBeInTheDocument();
  });

  it('between two periods a row never says its weeks: they are those of the line above', async () => {
    await show(makeReport({ metrics: { weight: { ...comparedMetric('weight', 82, 81), beforeRange: { from: '2026-06-29', to: '2026-09-20' }, nowRange: { from: '2026-09-21', to: '2026-12-20' } } } }));
    expect(within(row('Peso')).getByRole('rowheader')).toHaveTextContent(/^Peso$/);
  });

  it('under 375 px the name goes on its own line and is still the header of its three figures', async () => {
    await show(makeReport());
    const weight = row('Peso');
    expect(weight).toHaveClass('max-[374px]:grid');
    expect(within(weight).getByRole('rowheader')).toHaveClass('max-[374px]:col-span-3');
    expect(within(weight).getAllByRole('cell')).toHaveLength(3);
  });

  it('a report without any data says that nothing can be compared, in every row', async () => {
    await show(emptyReport);
    expect(screen.getAllByText('Sin datos para comparar')).toHaveLength(10);
    expect(screen.getByText('Aún no hay una semana completa en este periodo.')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/NaN|null/);
  });

  it.each([
    ['/informe', '/cuerpo', 'Cuerpo'],
    ['/informe?de=actividad&periodo=7d', '/actividad?periodo=7d', 'Actividad'],
    ['/informe?de=nada', '/cuerpo', 'Cuerpo'],
  ])('at %s the link at the top goes back to %s', async (address, to, name) => {
    await show(makeReport(), address);
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', to);
  });

  it('an unknown origin is taken out of the address', async () => {
    const { router } = await show(makeReport(), '/informe?de=nada&periodo=7d');
    expect(router.state.location.search).toBe('?periodo=7d');
  });

  it('changing the period keeps where it came from', async () => {
    mockFetch({ status: 200, body: makeReport() }, { status: 200, body: makeReport() });
    const router = open('/informe?de=entrenos');
    await screen.findByRole('table');
    await userEvent.click(screen.getByRole('radio', { name: 'Año' }));
    expect(router.state.location.search).toBe('?de=entrenos&periodo=anio');
  });

  it('after two quick changes shows the last one, although its answer arrives first', async () => {
    const answers = new Map<string, (report: Report) => void>();
    const fetchMock = mockFetch({ status: 200, body: makeReport() });
    open();
    await screen.findByRole('table');
    fetchMock.mockImplementation(
      (url?: unknown) =>
        new Promise((resolve) => answers.set(String(url), (body) => resolve(new Response(JSON.stringify(body), { status: 200 })))),
    );
    await userEvent.click(screen.getByRole('radio', { name: '30 días' }));
    expect(screen.getByRole('status')).toHaveTextContent('Cargando el informe…');
    await userEvent.click(screen.getByRole('radio', { name: 'Año' }));
    await act(async () => answers.get('/report?period=ytd')!(makeReport({ kind: 'first_last' })));
    await act(async () => answers.get('/report?period=30d')!(makeReport()));
    expect(screen.getByText(/^Antes: 5 al 11 ene\./)).toBeInTheDocument();
  });

  it('if it fails offers to try again, with the selector in place', async () => {
    mockFetch(new Error('offline'), { status: 200, body: makeReport() });
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar el informe');
    expect(screen.getByRole('radiogroup', { name: 'Periodo' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});
