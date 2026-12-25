import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { Report } from '@/api/report';
import { comparedMetric, emptyReport, makeReport, notComparedMetric } from '../test/report';
import { mockFetch } from '../test/mock-fetch';
import { answerByHand, busyArea } from '../test/period';
import { allowSelect } from '../test/stages';
import { InformeScreen } from './InformeScreen';

function open(address = '/informe') {
  const router = createMemoryRouter([{ path: '/informe', element: <InformeScreen /> }, { path: '*', element: <p>Otra</p> }], { initialEntries: [address] });
  render(<RouterProvider router={router} />);
  return router;
}
async function show(report: Report, address?: string) {
  const fetchMock = mockFetch({ status: 200, body: report });
  const router = open(address);
  await findReport();
  return { fetchMock, router };
}
/** The report is ready: its first card is there. */
const findReport = () => screen.findByRole('table', { name: /^Cuerpo:/ });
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

  it('shows the 13 rows in their four groups, with their units', async () => {
    await show(makeReport());
    expect(screen.getAllByRole('heading', { level: 2 }).map((group) => group.textContent)).toEqual(['Cuerpo', 'Actividad', 'Condición física', 'Entrenos por semana']);
    expect(figures('Peso')).toEqual(['82.3 kg', '80.9 kg', '−1.4 kg']);
    expect(figures('Grasa corporal')).toEqual(['21.9 %', '20.5 %', '−1.4 puntos']);
    expect(figures('Masa muscular')).toEqual(['38.2 kg', '38.9 kg', '+0.7 kg']);
    expect(figures('Masa grasa')).toEqual(['18.0 kg', '16.6 kg', '−1.4 kg']);
    expect(figures('Grasa visceral')).toEqual(['9.0', '8.0', '−1.0']);
    const names = screen.getAllByRole('rowheader').map((cell) => cell.textContent);
    expect(names).toHaveLength(13);
    expect(names.slice(0, 5)).toEqual(['Peso', 'Grasa corporal', 'Masa muscular', 'Masa grasa', 'Grasa visceral']);
    expect(figures('Pasos al día')).toEqual(['9,450', '10,210', '+760']);
    expect(figures('Gasto diario')).toEqual(['2,410 kcal', '2,440 kcal', '+30 kcal']);
    expect(figures('Sueño')).toEqual(['6 h 39 min', '6 h 52 min', '+13 min']);
    expect(figures('VO2max')).toEqual(['41.2', '42.3', '+1.1']);
    expect(figures('FC en reposo')).toEqual(['59 lpm', '57 lpm', '−2 lpm']);
    expect(figures('HRV \\(SDNN\\)')).toEqual(['47 ms', '49 ms', '+2 ms']);
    expect(figures('Sesiones de fuerza')).toEqual(['2.4', '3.2', '+0.8']);
    expect(figures('Series')).toEqual(['38', '41', '+3']);
    expect(screen.getByText('Promedios de cada periodo. El cambio de la grasa corporal va en puntos porcentuales.')).toBeInTheDocument();
  });

  it('a row without enough data says so, and the others compare', async () => {
    await show(makeReport({ metrics: { vo2max: notComparedMetric('vo2max') } }));
    expect(figures('VO2max')).toEqual(['Sin datos para comparar']);
    expect(figures('FC en reposo')).toHaveLength(3);
  });

  it('without scale data muscle mass and visceral fat say so, and fat mass compares', async () => {
    await show(makeReport({ metrics: { muscleMass: notComparedMetric('muscleMass'), visceralFat: notComparedMetric('visceralFat') } }));
    expect(figures('Masa muscular')).toEqual(['Sin datos para comparar']);
    expect(figures('Grasa visceral')).toEqual(['Sin datos para comparar']);
    expect(figures('Masa grasa')).toHaveLength(3);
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

  it('a report without any data says that nothing can be compared, in every row', async () => {
    await show(emptyReport);
    expect(screen.getAllByText('Sin datos para comparar')).toHaveLength(13);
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

  it('the arrow of the link at the top starts where the title does', async () => {
    await show(makeReport());
    // The padding that the button has with an icon would win over that of the link.
    expect(screen.getByRole('link', { name: 'Cuerpo' })).toHaveClass('-ml-1', 'has-[>svg]:px-1');
  });

  it('an unknown origin is taken out of the address', async () => {
    const { router } = await show(makeReport(), '/informe?de=nada&periodo=7d');
    expect(router.state.location.search).toBe('?periodo=7d');
  });

  it('changing the period keeps where it came from', async () => {
    mockFetch({ status: 200, body: makeReport() }, { status: 200, body: makeReport() });
    const router = open('/informe?de=entrenos');
    await findReport();
    await userEvent.click(screen.getByRole('radio', { name: 'Año' }));
    expect(router.state.location.search).toBe('?de=entrenos&periodo=anio');
  });

  it('after two quick changes shows the last one, although its answer arrives first', async () => {
    const answers = new Map<string, (report: Report) => void>();
    const fetchMock = mockFetch({ status: 200, body: makeReport() });
    open();
    await findReport();
    fetchMock.mockImplementation(
      (url?: unknown) =>
        new Promise((resolve) => answers.set(String(url), (body) => resolve(new Response(JSON.stringify(body), { status: 200 })))),
    );
    await userEvent.click(screen.getByRole('radio', { name: '30 días' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Año' }));
    await act(async () => answers.get('/report?period=ytd')!(makeReport({ kind: 'first_last' })));
    await act(async () => answers.get('/report?period=30d')!(makeReport()));
    expect(screen.getByText(/^Antes: 5 al 11 ene\./)).toBeInTheDocument();
  });

  it('the old figures stay with their dates, in an area with aria-busy, until the new ones arrive', async () => {
    const answer = answerByHand((await show(makeReport())).fetchMock);
    const old = figures('Peso');
    await userEvent.click(screen.getByRole('radio', { name: 'Año' }));
    expect(busyArea()).toContainElement(row('Peso'));
    expect(busyArea()).toContainElement(screen.getByText(/^Antes: 22 jun al 20 sep\./));
    expect(figures('Peso')).toEqual(old);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await answer('/report?period=ytd', makeReport({ kind: 'first_last', metrics: { weight: comparedMetric('weight', 84.4, 79.9) } }));
    expect(busyArea()).toBeNull();
    expect(screen.getByText(/^Antes: 5 al 11 ene\./)).toBeInTheDocument();
    expect(figures('Peso').join()).toContain('79.9');
  });

  it('an error replaces the content and "Reintentar" shows the skeleton', async () => {
    const answer = answerByHand((await show(makeReport())).fetchMock);
    await userEvent.click(screen.getByRole('radio', { name: 'Año' }));
    await answer('/report?period=ytd', { error: 'INTERNAL' }, 500);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(screen.getByRole('status')).toHaveTextContent('Cargando el informe…');
  });

  it('if it fails offers to try again, with the selector in place', async () => {
    mockFetch(new Error('offline'), { status: 200, body: makeReport() });
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar el informe');
    expect(screen.getByRole('radiogroup', { name: 'Periodo' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await findReport()).toBeInTheDocument();
  });

  describe('by stages', () => {
    // Made-up stages, newest first. The first one is open; dates far in the past, so they have all started.
    const stages = [
      { id: 'c', name: 'Etapa C', kind: 'other', startsOn: '2024-11-04', endsOn: null, note: null },
      { id: 'b', name: 'Etapa B', kind: 'deficit', startsOn: '2024-05-13', endsOn: '2024-10-27', note: null },
      { id: 'a', name: 'Etapa A', kind: 'transition', startsOn: '2024-02-05', endsOn: '2024-05-05', note: null },
    ];
    const stageReport = (before: string | null, now: string) =>
      ({
        ...makeReport(),
        // Against its first week, both sides have the same stage.
        before: { range: { from: '2024-05-13', to: '2024-10-27' }, weeks: 24, stage: { ...stages.find(({ id }) => id === (before ?? now))! } },
        now: { range: { from: '2024-11-04', to: '2026-12-20' }, weeks: 110, stage: { ...stages.find(({ id }) => id === now)! } },
      }) as Report;

    /** Answers by address: the stages, and a report for any query. */
    function answer(list = stages, report: (url: string) => Report = () => stageReport('b', 'c')) {
      const fetchMock = vi.fn(async (url: string) =>
        new Response(JSON.stringify(url === '/stages' ? { stages: list } : report(url)), { status: 200 }),
      );
      vi.stubGlobal('fetch', fetchMock);
      return fetchMock;
    }
    const reportCalls = (fetchMock: ReturnType<typeof answer>) => fetchMock.mock.calls.map(([url]) => url).filter((url) => url.startsWith('/report'));
    /** The two lines under a list: its dates and its weeks. */
    const under = (name: string) =>
      [...screen.getByRole('combobox', { name }).parentElement!.querySelectorAll('p')].map((line) => line.textContent);
    beforeEach(allowSelect);

    it('compares the latest stage with the one before, and says their dates and weeks', async () => {
      const fetchMock = answer();
      open('/informe?vista=etapas&periodo=7d');
      await findReport();
      expect(reportCalls(fetchMock)).toEqual(['/report?stage=c&against=b']);
      expect(screen.getByRole('combobox', { name: 'Antes' })).toHaveTextContent('Etapa B');
      expect(screen.getByRole('combobox', { name: 'Ahora' })).toHaveTextContent('Etapa C');
      expect(under('Antes')).toEqual(['13 may al 27 oct 2024', '24 semanas']);
      expect(under('Ahora')).toEqual(['4 nov 2024 a hoy', '110 semanas']);
      expect(screen.queryByRole('radiogroup', { name: 'Periodo' })).not.toBeInTheDocument();
      expect(screen.getByText('El cambio de la grasa corporal va en puntos porcentuales.')).toBeInTheDocument();
    });

    it('the first option of Antes compares a stage with its own first week, and the stage of Ahora is disabled there', async () => {
      const fetchMock = answer();
      const router = open('/informe?vista=etapas');
      await findReport();
      await userEvent.click(screen.getByRole('combobox', { name: 'Antes' }));
      const options = await screen.findAllByRole('option');
      expect(options.map((option) => option.textContent)).toEqual(['Primera semana de la misma etapa', 'Etapa C', 'Etapa B', 'Etapa A']);
      expect(screen.getByRole('option', { name: 'Etapa C' })).toHaveAttribute('aria-disabled', 'true');
      await userEvent.click(screen.getByRole('option', { name: 'Primera semana de la misma etapa' }));
      await findReport();
      expect(reportCalls(fetchMock).at(-1)).toBe('/report?stage=c&against=first_week');
      expect(router.state.location.search).toBe('?vista=etapas&antes=inicio');
    });

    it('choosing in Ahora the stage of Antes moves Antes to the first option', async () => {
      const fetchMock = answer();
      const router = open('/informe?vista=etapas');
      await findReport();
      await userEvent.click(screen.getByRole('combobox', { name: 'Ahora' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Etapa B' }));
      await findReport();
      expect(screen.getByRole('combobox', { name: 'Antes' })).toHaveTextContent('Primera semana de la misma etapa');
      expect(reportCalls(fetchMock).at(-1)).toBe('/report?stage=b&against=first_week');
      expect(router.state.location.search).toBe('?vista=etapas&ahora=b&antes=inicio');
    });

    it('a stage that no longer exists is the default, and the address is corrected', async () => {
      const fetchMock = answer();
      const router = open('/informe?vista=etapas&ahora=borrada&antes=a');
      await findReport();
      expect(reportCalls(fetchMock)).toEqual(['/report?stage=c&against=a']);
      expect(router.state.location.search).toBe('?vista=etapas&antes=a');
    });

    it('without stages says how to make one, with a link to Ajustes', async () => {
      answer([]);
      open('/informe?vista=etapas&periodo=30d');
      expect(await screen.findByText('Aún no tienes etapas')).toBeInTheDocument();
      expect(screen.getByText('Ponle nombre y fechas a un periodo, como un déficit, para compararlo con otro.')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Ir a Ajustes' })).toHaveAttribute('href', '/ajustes?periodo=30d');
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('if the stages or their report fail, says which one and offers to try again', async () => {
      mockFetch(new Error('offline'), { status: 200, body: { stages } }, new Error('offline'), { status: 200, body: stageReport('b', 'c') });
      open('/informe?vista=etapas');
      expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar tus etapas');
      await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
      expect(await screen.findByRole('combobox', { name: 'Ahora' })).toBeInTheDocument();
      expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar el informe');
      await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
      expect(await findReport()).toBeInTheDocument();
    });

    it('a stage that has not started has 0 weeks', async () => {
      const future = { id: 'f', name: 'Etapa F', kind: 'other' as const, startsOn: '2099-01-05', endsOn: null };
      answer([{ ...future, note: null }], () => ({
        ...emptyReport,
        before: { range: null, weeks: 0, stage: future },
        now: { range: null, weeks: 0, stage: future },
      }));
      open('/informe?vista=etapas');
      await findReport();
      expect(under('Ahora')).toEqual(['Empieza el 5 ene 2099', '0 semanas']);
      expect(screen.getAllByText('Sin datos para comparar')).toHaveLength(13);
    });

    it('"Periodos" keeps its period on coming back', async () => {
      answer();
      const router = open('/informe?periodo=anio&de=actividad');
      await findReport();
      await userEvent.click(screen.getByRole('radio', { name: 'Etapas' }));
      await screen.findByRole('combobox', { name: 'Ahora' });
      expect(router.state.location.search).toBe('?periodo=anio&de=actividad&vista=etapas');
      await userEvent.click(screen.getByRole('radio', { name: 'Periodos' }));
      expect(screen.getByRole('radio', { name: 'Año' })).toBeChecked();
      expect(router.state.location.search).toBe('?periodo=anio&de=actividad');
    });

    it('going to "Periodos" leaves the stages out of the address', async () => {
      answer();
      const router = open('/informe?vista=etapas&ahora=b&antes=inicio');
      await findReport();
      await userEvent.click(screen.getByRole('radio', { name: 'Periodos' }));
      expect(router.state.location.search).toBe('');
    });

    const stagesLine = 'Compara el promedio de cada etapa. Para ver tu inicio contra hoy, usa Periodos → Todo.';
    const toAll = () => screen.queryByRole('link', { name: 'Periodos → Todo' });

    it('says under the picker what two stages compare, only once', async () => {
      answer();
      open('/informe?vista=etapas');
      await findReport();
      const line = toAll()!.closest('p')!;
      expect(line).toHaveTextContent(stagesLine);
      expect(screen.getByRole('combobox', { name: 'Ahora' }).compareDocumentPosition(line)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(line.compareDocumentPosition(await findReport())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(document.body.textContent!.match(/promedio/gi)).toHaveLength(1);
    });

    it('does not say it against the first week, which compares no averages', async () => {
      answer(stages, () => ({ ...stageReport(null, 'c'), kind: 'first_last' }));
      open('/informe?vista=etapas&antes=inicio');
      await findReport();
      expect(toAll()).not.toBeInTheDocument();
      expect(document.body).not.toHaveTextContent('Compara el promedio');
    });

    it('does not say it in "Periodos"', async () => {
      await show(makeReport());
      expect(toAll()).not.toBeInTheDocument();
    });

    it('does not say it without stages', async () => {
      answer([]);
      open('/informe?vista=etapas');
      await screen.findByText('Aún no tienes etapas');
      expect(toAll()).not.toBeInTheDocument();
    });

    it.each([
      ['/informe?vista=etapas', '?periodo=todo'],
      ['/informe?de=actividad&periodo=fechas&desde=2024-01-01&hasta=2024-02-01&vista=etapas&ahora=b&antes=a', '?de=actividad&periodo=todo'],
    ])('at %s its link opens "Periodos" in Todo and keeps where it came from', async (address, search) => {
      const fetchMock = answer();
      const router = open(address);
      await findReport();
      expect(toAll()).toHaveAttribute('href', `/informe${search}`);
      await userEvent.click(toAll()!);
      await findReport();
      expect(router.state.location.search).toBe(search);
      expect(screen.getByRole('radio', { name: 'Periodos' })).toBeChecked();
      expect(screen.getByRole('radio', { name: 'Todo' })).toBeChecked();
      expect(reportCalls(fetchMock).at(-1)).toBe('/report?period=all');
      // The link is gone: the focus goes to the choice it made, not to the page.
      expect(screen.getByRole('radio', { name: 'Periodos' })).toHaveFocus();
      // As the toggle: "Back" leaves the report.
      expect(router.state.historyAction).toBe('REPLACE');
    });

    it('moves the focus from its link without scrolling the page', async () => {
      answer();
      open('/informe?vista=etapas');
      await findReport();
      const focus = vi.spyOn(HTMLElement.prototype, 'focus');
      await userEvent.click(toAll()!);
      const periods = screen.getByRole('radio', { name: 'Periodos' });
      const moved = focus.mock.contexts.indexOf(periods);
      expect(focus.mock.calls[moved]).toEqual([{ preventScroll: true }]);
      focus.mockRestore();
    });

    it('on choosing another stage its dates change at once, and its weeks wait for the report', async () => {
      const fetchMock = answer();
      open('/informe?vista=etapas');
      await findReport();
      let arrive = () => {};
      fetchMock.mockImplementation(
        () => new Promise((resolve) => (arrive = () => resolve(new Response(JSON.stringify({ ...stageReport('a', 'c'), before: { ...stageReport('a', 'c').before, weeks: 13 } }), { status: 200 })))),
      );
      await userEvent.click(screen.getByRole('combobox', { name: 'Antes' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Etapa A' }));
      expect(busyArea()).toContainElement(row('Peso'));
      // The line of the weeks is there, empty, so nothing under it moves.
      expect(under('Antes')).toEqual(['5 feb al 5 may 2024', '']);
      expect(under('Ahora')).toEqual(['4 nov 2024 a hoy', '']);
      expect(toAll()).toBeInTheDocument();
      await act(async () => arrive());
      expect(under('Antes')).toEqual(['5 feb al 5 may 2024', '13 semanas']);
    });

    it('the skeleton of two stages has room for the start and end of each one', async () => {
      const fetchMock = answer();
      fetchMock.mockImplementation(async (url) => (url === '/stages' ? new Response(JSON.stringify({ stages })) : new Promise(() => {})));
      open('/informe?vista=etapas');
      await screen.findByRole('combobox', { name: 'Antes' });
      expect(screen.getByRole('status')).toHaveTextContent('Cargando el informe…');
      expect(toAll()).toBeInTheDocument();
      expect(document.querySelector('[data-text="Inicio → fin:"]')).toBeInTheDocument();
    });

    it('from two stages to the first week, the line about averages stays as long as the averages', async () => {
      const fetchMock = answer();
      open('/informe?vista=etapas');
      await findReport();
      const respond = answerByHand(fetchMock);
      await userEvent.click(screen.getByRole('combobox', { name: 'Antes' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Primera semana de la misma etapa' }));
      expect(toAll()).toBeInTheDocument();
      await respond('/report?stage=c&against=first_week', { ...stageReport(null, 'c'), kind: 'first_last' });
      expect(toAll()).not.toBeInTheDocument();
    });

    it('a name of 60 characters fits in its list: it takes up to two lines and is cut there', async () => {
      const long = 'X'.repeat(60);
      answer([{ ...stages[0], name: long }, stages[1]], () => stageReport('b', 'c'));
      open('/informe?vista=etapas');
      await findReport();
      const now = screen.getByRole('combobox', { name: 'Ahora' });
      expect(now).toHaveTextContent(long);
      // As wide as its column, and not wider: the name is cut by the list, not by the screen.
      expect(now).toHaveClass('w-full', 'min-w-0', 'whitespace-normal', 'wrap-anywhere', '*:data-[slot=select-value]:line-clamp-2');
      expect(now).not.toHaveClass('whitespace-nowrap');
      // The default of the component would undo the cut.
      expect(now).not.toHaveClass('*:data-[slot=select-value]:flex');
    });
  });
});
