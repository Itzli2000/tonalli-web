import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { Activity } from '@/api/activity';
import { compared, days, emptyActivity, emptyPeriod, makeActivity, noMonths, notCompared, withComparisons, without } from '../test/activity';
import { mockFetch } from '../test/mock-fetch';
import { answerByHand, busyArea } from '../test/period';
import { paragraph } from '../test/text';
import { mockWideScreen } from '../test/wide-screen';
import { ActividadScreen } from './ActividadScreen';

const open = (address = '/actividad') => render(<MemoryRouter initialEntries={[address]}><ActividadScreen /></MemoryRouter>);
async function show(activity: Activity, address?: string) {
  const fetchMock = mockFetch({ status: 200, body: activity });
  open(address);
  await screen.findByRole('heading', { level: 2, name: 'Pasos' });
  return fetchMock;
}
const card = (name: string) => screen.getByRole('heading', { level: 2, name }).closest<HTMLElement>('[data-slot=card]')!;
const steps = days(9000, 2500);
const nothing = without(steps, [0, 89]);

describe('ActividadScreen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks the API with the session cookie', async () => {
    const fetchMock = mockFetch({ status: 200, body: makeActivity() });
    open();
    await screen.findByRole('heading', { level: 2, name: 'Pasos' });
    expect(fetchMock).toHaveBeenCalledWith('/activity', expect.objectContaining({ credentials: 'include' }));
  });

  it('asks for the period of the address', async () => {
    const fetchMock = mockFetch({ status: 200, body: makeActivity({ key: '7d' }) });
    open('/actividad?periodo=7d&comparar=si');
    await screen.findByRole('heading', { level: 2, name: 'Pasos' });
    expect(fetchMock).toHaveBeenCalledWith('/activity?period=7d&compare=previous', expect.anything());
    expect(screen.getByRole('radio', { name: '7 días' })).toBeChecked();
  });

  it.each([
    ['90d', '2026-01-15', 'Por semana hasta el 19 dic, por día después.'],
    ['7d', '2026-12-20', 'Una barra por día, del 14 al 20 dic.'],
    ['30d', '2026-12-20', 'Una barra por día, del 21 nov al 20 dic.'],
    ['ytd', '2026-05-20', 'Una barra por semana, del 1 ene al 20 may.'],
    ['ytd', '2026-12-20', 'Una barra por mes, del 1 ene al 20 dic.'],
    ['all', '2026-12-20', 'Una barra por mes, del 11 mar 2025 al 20 dic.'],
  ] as const)('in %s up to %s says how the bars are grouped', async (key, asOf, text) => {
    await show(makeActivity({ key, asOf }));
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('the old figures stay, in an area with aria-busy, until the new ones arrive, and the last choice wins', async () => {
    const answer = answerByHand(await show(makeActivity({ key: '30d', asOf: '2026-12-20' })));
    const old = 'Una barra por día, del 21 nov al 20 dic.';
    await userEvent.click(screen.getByRole('radio', { name: 'Año' }));
    await userEvent.click(screen.getByRole('radio', { name: '7 días' }));
    expect(screen.getByRole('radio', { name: '7 días' })).toBeChecked();
    expect(busyArea()).toContainElement(card('Pasos'));
    // The line about the bars is of the bars on the screen.
    expect(screen.getByText(old).parentElement).toHaveClass('opacity-60', 'delay-300');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await answer('/activity?period=7d', makeActivity({ key: '7d', asOf: '2026-12-20' }));
    await answer('/activity?period=ytd', makeActivity({ key: 'ytd', asOf: '2026-12-20' }));
    expect(busyArea()).toBeNull();
    expect(screen.getByText('Una barra por día, del 14 al 20 dic.').parentElement).not.toHaveClass('opacity-60');
    expect(screen.queryByText(old)).not.toBeInTheDocument();
  });

  it('the selector keeps the focus when the new figures arrive', async () => {
    const answer = answerByHand(await show(makeActivity()));
    await userEvent.click(screen.getByRole('radio', { name: '7 días' }));
    await answer('/activity?period=7d', makeActivity({ key: '7d' }));
    expect(screen.getByRole('radio', { name: '7 días' })).toHaveFocus();
  });

  it('the compared dates change with the figures', async () => {
    const withDates = (from: string, to: string) => ({
      ...withComparisons(makeActivity()),
      comparison: { kind: 'average' as const, beforeRange: { from: '2026-01-05', to: '2026-01-11' }, nowRange: { from, to } },
    });
    const answer = answerByHand(await show(withDates('2026-01-12', '2026-01-18'), '/actividad?comparar=si'));
    await userEvent.click(screen.getByRole('radio', { name: '7 días' }));
    expect(screen.getByText(paragraph('5 al 11 ene contra 12 al 18 ene'))).toHaveClass('opacity-60');
    await answer('/activity?period=7d&compare=previous', withDates('2026-01-13', '2026-01-19'));
    expect(screen.getByText(paragraph('5 al 11 ene contra 13 al 19 ene'))).toBeInTheDocument();
  });

  it('an error replaces the content and "Reintentar" shows the skeleton', async () => {
    const answer = answerByHand(await show(makeActivity()));
    await userEvent.click(screen.getByRole('radio', { name: '7 días' }));
    await answer('/activity?period=7d', { error: 'INTERNAL' }, 500);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu actividad…');
  });

  it('in 7 d keeps the fitness by month and the last 14 days', async () => {
    await show(makeActivity({ key: '7d', asOf: '2026-12-20' }), '/actividad?periodo=7d');
    for (const name of ['Condición física por mes', 'Últimos 14 días']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
  });

  it('by days, without any data, does not wait for a whole day', async () => {
    mockFetch({ status: 200, body: { ...emptyActivity, period: { ...emptyActivity.period, key: '7d', unit: 'day' } } });
    open('/actividad?periodo=7d');
    expect(await screen.findByText('Tu actividad aparece aquí cuando llegan los primeros datos.')).toBeInTheDocument();
  });

  it('with data, but none in the period, keeps the selector over empty cards', async () => {
    await show(emptyPeriod);
    expect(screen.getByRole('radiogroup', { name: 'Periodo' })).toBeInTheDocument();
    expect(within(card('Pasos')).getByText('Sin datos de pasos en este periodo')).toBeInTheDocument();
    expect(screen.queryByText('Aún no hay datos')).not.toBeInTheDocument();
  });

  it('each headline is the latest average of 7 days', async () => {
    await show(makeActivity({ steps: days(9000), sleep: days(412), totalKcal: days(2369) }));
    expect(within(card('Gasto diario')).getByText('2,369')).toBeInTheDocument();
    expect(within(card('Pasos')).getByText('9,000')).toBeInTheDocument();
    expect(within(card('Sueño')).getByText('6 h 52 min')).toBeInTheDocument();
  });

  it('counts the days and nights against the goal', async () => {
    await show({ ...makeActivity(), stepsGoalDays: { reached: 38, withData: 80 }, sleepGoalNights: { reached: 36, withData: 77 } });
    expect(card('Pasos')).toHaveTextContent('38 de 80 días llegaron a la meta.');
    expect(card('Sueño')).toHaveTextContent('41 de 77 noches bajo la meta.');
  });

  it.each([
    [{ reached: 1, withData: 80 }, '1 de 80 días llegó a la meta.'],
    [{ reached: 1, withData: 1 }, '1 de 1 día llegó a la meta.'],
    [{ reached: 0, withData: 1 }, '0 de 1 día llegaron a la meta.'],
  ])('counts one day in singular', async (stepsGoalDays, text) => {
    await show({ ...makeActivity(), stepsGoalDays });
    expect(card('Pasos')).toHaveTextContent(text);
  });

  it('counts one night in singular', async () => {
    await show({ ...makeActivity(), sleepGoalNights: { reached: 0, withData: 1 } });
    expect(card('Sueño')).toHaveTextContent('1 de 1 noche bajo la meta.');
  });

  it('explains the gaps of the watch once, and each card only its own', async () => {
    const watch: [number, number][] = [[21, 27], [79, 79]];
    await show(makeActivity({
      activeKcal: without(days(600), ...watch), steps: without(steps, ...watch), sleep: without(days(420), ...watch, [84, 84]),
    }));
    expect(screen.getByText('Sin datos del reloj: 8 al 14 nov y 5 ene')).toBeInTheDocument();
    expect(screen.getAllByText(/Sin datos del reloj:/)).toHaveLength(1);
    expect(card('Sueño')).toHaveTextContent('Sin datos de sueño: 10 ene.');
    expect(card('Pasos')).not.toHaveTextContent('Sin datos');
  });

  // Steps can come from the phone on a day without the watch.
  it('a day with steps and without calories is a gap of its card only', async () => {
    await show(makeActivity({ activeKcal: without(days(600), [79, 79]), steps }));
    expect(screen.queryByText(/Sin datos del reloj:/)).not.toBeInTheDocument();
    expect(card('Gasto diario')).toHaveTextContent('Sin datos de calorías activas: 5 ene.');
  });

  it('sums up many gaps instead of listing them', async () => {
    const many: [number, number][] = [[2, 2], [10, 12], [30, 30], [40, 40], [70, 70]];
    await show(makeActivity({ activeKcal: without(days(600), ...many), steps: without(steps, ...many) }));
    expect(screen.getByText('Sin datos del reloj: 7 días en 5 periodos, el más largo del 28 al 30 oct')).toBeInTheDocument();
  });

  it('a card without data says so, without a chart, a count or a list of dates', async () => {
    await show(makeActivity({ sleep: nothing }));
    const sleep = within(card('Sueño'));
    expect(sleep.getByText('Sin datos de sueño en este periodo')).toBeInTheDocument();
    expect(sleep.queryByRole('img')).not.toBeInTheDocument();
    expect(card('Sueño')).not.toHaveTextContent(/noches bajo|NaN|null/);
    expect(within(card('Pasos')).getByRole('img')).toBeInTheDocument();
  });

  it('with too few days for the average keeps the bars and says there is no average', async () => {
    await show(makeActivity({ steps: without(steps, [0, 87]) }));
    const card_ = within(card('Pasos'));
    expect(card_.getByText('Sin promedio')).toBeInTheDocument();
    expect(card_.getByRole('img')).toBeInTheDocument();
  });

  describe('by days', () => {
    const averages = { totalKcal: 2103, steps: 9482, sleepMin: 423 };
    const figure = (name: string) => card(name).querySelector('[data-slot=card-action]')!.textContent;
    const about = (name: string) => card(name).querySelector('[data-slot=card-description]')!.textContent;
    const NAMES = ['Gasto diario', 'Pasos', 'Sueño'];

    it('the figure of each card is the average of the period, with its days', async () => {
      await show(makeActivity({ key: '30d', averages }));
      expect(NAMES.map(figure)).toEqual(['2,103 kcal', '9,482', '7 h 3 min']);
      expect(NAMES.map(about)).toEqual(['Total, promedio de 30 días', 'Promedio de 30 días', 'Promedio de 30 noches']);
    });

    it('it is the same figure as "Ahora"', async () => {
      const activity = withComparisons(makeActivity({ key: '30d', averages }), { steps: compared(9682, 9482) });
      await show(activity, '/actividad?periodo=30d&comparar=si');
      expect(within(card('Pasos')).getByText('Ahora').nextElementSibling).toHaveTextContent(figure('Pasos')!);
    });

    it('one day is one day', async () => {
      const day = { from: '2026-01-15', to: '2026-01-15' };
      const activity = makeActivity({ key: '7d', averages });
      await show({ ...activity, period: { ...activity.period, key: 'custom', range: day } });
      expect(NAMES.map(about)).toEqual(['Total, promedio de 1 día', 'Promedio de 1 día', 'Promedio de 1 noche']);
    });

    it('the line of the chart is still the average of 7 days, and says so', async () => {
      await show(makeActivity({ key: '30d', averages }));
      const pasos = within(card('Pasos'));
      expect(pasos.getByText('Promedio de 7 días')).toBeInTheDocument();
      expect(pasos.getByRole('img')).toHaveAccessibleName(/Promedio de 7 días: de /);
      expect(within(card('Gasto diario')).getByText('Total')).toBeInTheDocument();
    });

    it('without an average keeps the bars and says there is none', async () => {
      await show(makeActivity({ key: '7d', averages: { ...averages, steps: null } }));
      expect(figure('Pasos')).toBe('Sin promedio');
      expect(within(card('Pasos')).getByRole('img')).toBeInTheDocument();
    });
  });

  it('without any data shows one message', async () => {
    mockFetch({ status: 200, body: emptyActivity });
    open();
    expect(await screen.findByText('Aún no hay datos')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Actividad' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Periodo' })).not.toBeInTheDocument();
  });

  // The watch can send only its monthly figures, and the phone only its steps.
  it.each<[string, Activity]>([
    ['a month of fitness', { ...emptyActivity, fitnessMonthly: makeActivity({ restingHr: noMonths, hrvSdnn: noMonths }).fitnessMonthly }],
    ['a value of the last 14 days', {
      ...emptyActivity, last14: emptyActivity.last14.map((row, i) => (i === 3 ? { ...row, exerciseMin: 0 } : row)),
    }],
  ])('with only %s shows the report', async (_, activity) => {
    await show(activity);
    expect(screen.queryByText('Aún no hay datos')).not.toBeInTheDocument();
  });

  it('the months of sleep, which are not shown, do not count as data', async () => {
    mockFetch({
      status: 200,
      body: { ...emptyActivity, fitnessMonthly: emptyActivity.fitnessMonthly.map((month) => ({ ...month, sleepMin: 400 })) },
    });
    open();
    expect(await screen.findByText('Aún no hay datos')).toBeInTheDocument();
  });

  it('shows the fitness and the last days after the daily cards', async () => {
    await show(makeActivity());
    expect(screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent)).toEqual([
      'Gasto diario', 'Pasos', 'Sueño', 'Condición física por mes', 'Últimos 14 días',
    ]);
  });

  it('while it loads says so, with the place of every card', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    open();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu actividad…');
    expect(screen.getByRole('status').querySelectorAll('[data-slot=card]')).toHaveLength(5);
    expect(screen.getByRole('radiogroup', { name: 'Periodo' })).toBeInTheDocument();
  });

  it('if it fails offers to try again', async () => {
    mockFetch(new Error('offline'), { status: 200, body: makeActivity() });
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar tu actividad');
    expect(screen.getByRole('radiogroup', { name: 'Periodo' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Pasos' })).toBeInTheDocument();
  });

  const moving = (name: string) => card(name).querySelectorAll('[class*="motion-safe:"]').length > 0;

  it('in one column moves only the first chart: the others are below the fold', async () => {
    await show(makeActivity());
    expect(['Gasto diario', 'Pasos', 'Sueño'].map(moving)).toEqual([true, false, false]);
  });

  it('in three columns moves the three, and nothing on coming back', async () => {
    mockWideScreen(true);
    mockFetch({ status: 200, body: makeActivity() }, { status: 200, body: makeActivity() });
    const { unmount } = open();
    await screen.findByRole('heading', { level: 2, name: 'Pasos' });
    expect(['Gasto diario', 'Pasos', 'Sueño'].map(moving)).toEqual([true, true, true]);
    expect(['Condición física por mes', 'Últimos 14 días'].map(moving)).toEqual([false, false]);
    unmount();
    open();
    await screen.findByRole('heading', { level: 2, name: 'Pasos' });
    expect(['Gasto diario', 'Pasos', 'Sueño'].map(moving)).toEqual([false, false, false]);
  });

  it('the entrance does not run again when the period changes', async () => {
    const answer = answerByHand(await show(makeActivity()));
    expect(moving('Gasto diario')).toBe(true);
    await userEvent.click(screen.getByRole('radio', { name: '30 días' }));
    await answer('/activity?period=30d', makeActivity({ key: '30d' }));
    expect(moving('Gasto diario')).toBe(false);
  });

  describe('with "Comparar"', () => {
    const figures = (name: string) =>
      ['Antes', 'Ahora', 'Cambio'].map((column) => within(card(name)).getByText(column).nextElementSibling!.textContent);

    it('shows before, now and change in each daily card, energy by its total', async () => {
      await show(
        withComparisons(makeActivity(), { totalKcal: compared(2300, 2350), steps: compared(8800, 9100), sleepMin: compared(400, 412) }),
        '/actividad?comparar=si',
      );
      expect(figures('Gasto diario')).toEqual(['2,300 kcal', '2,350 kcal', '+50 kcal']);
      expect(figures('Pasos')).toEqual(['8,800', '9,100', '+300']);
      expect(figures('Sueño')).toEqual(['6 h 40 min', '6 h 52 min', '+12 min']);
      expect(screen.getByText('Las líneas son de 12 meses; la comparación, de los 90 días.')).toBeInTheDocument();
    });

    it('one card without enough data says so, and the others compare', async () => {
      await show(withComparisons(makeActivity(), { steps: notCompared }), '/actividad?comparar=si');
      expect(within(card('Pasos')).getByText('Sin datos para comparar')).toBeInTheDocument();
      expect(within(card('Sueño')).getByText('Cambio')).toBeInTheDocument();
    });

    it('without it shows no figures', async () => {
      await show(makeActivity());
      expect(screen.queryByText('Antes')).not.toBeInTheDocument();
      expect(screen.queryByText('Sin datos para comparar')).not.toBeInTheDocument();
    });
  });
});

describe('ActividadScreen, "Ver informe"', () => {
  afterEach(() => vi.unstubAllGlobals());
  const reportButton = () => screen.queryByRole('link', { name: 'Ver informe' });

  it('in Año compares the dates of the comparison and opens the report from Actividad', async () => {
    const activity = withComparisons(makeActivity({ key: 'ytd' }), {}, 'first_last');
    const ranges = { beforeRange: { from: '2026-01-05', to: '2026-01-11' }, nowRange: { from: '2026-01-12', to: '2026-01-18' } };
    await show({ ...activity, comparison: { kind: 'first_last', ...ranges } }, '/actividad?periodo=anio&comparar=si');
    expect(screen.getByText(paragraph('5 al 11 ene contra 12 al 18 ene'))).toBeInTheDocument();
    expect(reportButton()).toHaveAttribute('href', '/informe?de=actividad&periodo=anio&comparar=si');
  });

  it('without "Comparar" has only the button', async () => {
    await show(makeActivity());
    expect(reportButton()).toHaveAttribute('href', '/informe?de=actividad');
    expect(screen.queryByText(/contra/)).not.toBeInTheDocument();
  });

  it('is there while it loads and after an error, and not without any data', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    const loading = open();
    expect(reportButton()).toBeInTheDocument();
    loading.unmount();
    mockFetch(new Error('offline'));
    const failed = open();
    await screen.findByRole('alert');
    expect(reportButton()).toBeInTheDocument();
    failed.unmount();
    mockFetch({ status: 200, body: emptyActivity });
    open();
    await screen.findByText('Aún no hay datos');
    expect(reportButton()).not.toBeInTheDocument();
  });

  it('is there over a period without data', async () => {
    mockFetch({ status: 200, body: emptyPeriod });
    open();
    await screen.findByRole('heading', { level: 2, name: 'Pasos' });
    expect(reportButton()).toBeInTheDocument();
  });
});

describe('ActividadScreen, dates of your choice', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('in Todo they start with the days on the screen', async () => {
    const activity = makeActivity({ key: 'all' });
    await show(activity, '/actividad?periodo=todo');
    await userEvent.click(screen.getByRole('button', { name: 'Elegir fechas' }));
    expect(screen.getByLabelText('Desde')).toHaveValue(activity.period.range!.from);
  });
});
