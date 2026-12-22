import { act, fireEvent, render, screen, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { Body } from '@/api/body';
import { compared, emptyBody, makeBody, makeSevenDays, noWeeks, notCompared, scaleLatest, withComparison } from '../test/body';
import { mockFetch } from '../test/mock-fetch';
import { answerByHand, busyArea } from '../test/period';
import { paragraph } from '../test/text';
import { mockWideScreen } from '../test/wide-screen';
import { CuerpoScreen } from './CuerpoScreen';

const open = (address = '/cuerpo') => render(<MemoryRouter initialEntries={[address]}><CuerpoScreen /></MemoryRouter>);
async function show(body: Body, address?: string) {
  const fetchMock = mockFetch({ status: 200, body });
  open(address);
  await screen.findByRole('heading', { level: 2, name: 'Peso' });
  return fetchMock;
}
const card = (name: string) => screen.getByRole('heading', { level: 2, name }).closest<HTMLElement>('[data-slot=card]')!;

describe('CuerpoScreen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks the API with the session cookie', async () => {
    const fetchMock = await show(makeBody());
    expect(fetchMock).toHaveBeenCalledWith('/body', expect.objectContaining({ credentials: 'include' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Cuerpo' })).toBeInTheDocument();
    expect(screen.getByText('Tu peso, tu grasa y tu músculo, semana a semana')).toBeInTheDocument();
  });

  it('says the weight, its week and the average as the API sends them', async () => {
    await show(makeBody());
    expect(card('Peso')).toHaveTextContent('80.1 kg');
    expect(within(card('Peso')).getByText('Semana del 12 al 18 de enero')).toBeInTheDocument();
    expect(within(card('Peso')).getByText('Promedio de las 13 semanas: 80.9 kg.')).toBeInTheDocument();
  });

  it('without weigh-ins in the last week names the week of its figure', async () => {
    await show(makeBody({ weight: [...Array<null>(8).fill(null), 80.6, 80.5, 80.4, null, null] }));
    expect(card('Peso')).toHaveTextContent('80.4 kg');
    expect(within(card('Peso')).getByText('Semana del 29 de diciembre al 4 de enero')).toBeInTheDocument();
  });

  it('explains the usual range, and without stages does not name them', async () => {
    await show(makeBody());
    expect(within(card('Peso')).getByText('La franja es donde estuviste la mitad de las semanas.')).toBeInTheDocument();
    expect(screen.queryByText(/etapa/)).not.toBeInTheDocument();
  });

  it('draws the stages under the weight only, and says where they are', async () => {
    const stages: Body['stages'] = [
      { id: 'a', name: 'Etapa A', kind: 'deficit', startsOn: '2025-09-01', endsOn: '2025-11-30' },
      { id: 'b', name: 'Etapa B', kind: 'maintenance', startsOn: '2025-12-08', endsOn: null },
    ];
    await show(makeBody({ stages }));
    expect(card('Peso').querySelectorAll('[data-testid=stage]')).toHaveLength(2);
    expect(card('Grasa').querySelectorAll('[data-testid=stage]')).toHaveLength(0);
    expect(within(card('Peso')).getByText('La franja es donde estuviste la mitad de las semanas. Abajo, tus etapas.')).toBeInTheDocument();
  });

  it('with stages and without a usual range still says where they are', async () => {
    await show(makeBody({ usualRange: null, stages: [{ id: 'a', name: 'Etapa A', kind: 'other', startsOn: '2025-09-01', endsOn: null }] }));
    expect(within(card('Peso')).getByText('Abajo, tus etapas.')).toBeInTheDocument();
  });

  it('names the last stage after the sentence about them when its band has no room', async () => {
    await show(makeBody({ stages: [
      { id: 'a', name: 'Etapa A', kind: 'other', startsOn: '2025-10-20', endsOn: '2026-01-14' },
      { id: 'b', name: 'Etapa larga', kind: 'other', startsOn: '2026-01-17', endsOn: null },
    ] }));
    expect(
      within(card('Peso')).getByText('La franja es donde estuviste la mitad de las semanas. Abajo, tus etapas. La última es Etapa larga.'),
    ).toBeInTheDocument();
  });

  it('with stages, body fat keeps an empty row for them only side by side', async () => {
    await show(makeBody({ stages: [{ id: 'a', name: 'Etapa A', kind: 'other', startsOn: '2025-09-01', endsOn: null }] }));
    expect(card('Grasa').querySelector('[role=img]')!.closest('.relative')).toHaveClass('h-55.5', 'xl:h-63');
  });

  it('without stages, body fat has no room for them', async () => {
    await show(makeBody());
    expect(card('Grasa').querySelector('[role=img]')!.closest('.relative')).not.toHaveClass('xl:h-63');
  });

  it('without a usual range does not explain it', async () => {
    await show(makeBody({ usualRange: null }));
    expect(screen.queryByText(/franja|sueles/)).not.toBeInTheDocument();
  });

  it('explains the hollow dot only when there is one', async () => {
    await show(makeBody({ lowConfidence: [9] }));
    expect(within(card('Peso')).getByText('Semana con menos de 3 pesajes.')).toBeInTheDocument();
  });

  it('without weeks of few weigh-ins has no such note, nor one with the dates of a gap', async () => {
    await show(makeBody({ weight: [81, 81, null, null, ...Array<number>(9).fill(80.5)] }));
    expect(screen.queryByText(/menos de 3/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sin pesajes del|Sin pesajes:/)).not.toBeInTheDocument();
  });

  it('without a limit links to Ajustes, and with one does not', async () => {
    await show(makeBody({ limitKg: null }));
    expect(screen.getByRole('link', { name: 'Pon tu límite de peso' })).toHaveAttribute('href', '/ajustes');
    document.body.replaceChildren();
    await show(makeBody());
    expect(screen.queryByRole('link', { name: 'Pon tu límite de peso' })).not.toBeInTheDocument();
  });

  it('a card without data says so, without a chart', async () => {
    await show(makeBody({ weight: noWeeks, usualRange: null }));
    expect(within(card('Peso')).getByText('Sin pesajes en este periodo')).toBeInTheDocument();
    expect(within(card('Peso')).queryByRole('img')).not.toBeInTheDocument();
    expect(card('Peso')).not.toHaveTextContent(/NaN|null|Promedio/);
    expect(within(card('Grasa')).getByRole('img')).toBeInTheDocument();
  });

  it('a metric without a complete week in the period says so in its card, without a chart', async () => {
    const body = makeBody();
    body.weight.series = null;
    await show(body);
    expect(within(card('Peso')).getByText('Aún no hay una semana completa en este periodo')).toBeInTheDocument();
    expect(within(card('Peso')).queryByRole('img')).not.toBeInTheDocument();
    expect(within(card('Grasa')).getByRole('img')).toBeInTheDocument();
  });

  it('says the body fat, its week and its average, without a limit or a usual range', async () => {
    await show(makeBody());
    const fat = within(card('Grasa'));
    expect(card('Grasa')).toHaveTextContent('20.1 %');
    expect(fat.getByText('Semana del 12 al 18 de enero')).toBeInTheDocument();
    expect(fat.getByText('Promedio de las 13 semanas: 20.5 %.')).toBeInTheDocument();
    expect(fat.queryByText(/ímite|franja|sueles/)).not.toBeInTheDocument();
  });

  it.each([
    [{ delta: -0.6, weeks: 12 }, '0.6 puntos menos que hace 12 semanas.'],
    [{ delta: 0.4, weeks: 1 }, '0.4 puntos más que hace 1 semana.'],
    [{ delta: 0, weeks: 7 }, 'Igual que hace 7 semanas.'],
  ])('compares the body fat in words', async (change, text) => {
    await show(makeBody({ change }));
    expect(within(card('Grasa')).getByText(text)).toBeInTheDocument();
  });

  it('with nothing to compare says nothing', async () => {
    await show(makeBody({ bodyFat: noWeeks.with(12, 20.1), change: null }));
    expect(within(card('Grasa')).getByRole('img')).toBeInTheDocument();
    expect(screen.queryByText(/que hace/)).not.toBeInTheDocument();
  });

  it('without body fat says so in its card only', async () => {
    await show(makeBody({ bodyFat: noWeeks, change: null }));
    expect(within(card('Grasa')).getByText('Sin mediciones en este periodo')).toBeInTheDocument();
    expect(within(card('Peso')).getByRole('img')).toBeInTheDocument();
  });

  it('without any data shows one message, with a link to Ajustes', async () => {
    mockFetch({ status: 200, body: emptyBody });
    open();
    expect(await screen.findByText('Aún no hay datos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Ajustes' })).toHaveAttribute('href', '/ajustes');
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Periodo' })).not.toBeInTheDocument();
  });

  it('with data, but none in the period, keeps the selector over two empty cards, so the period can be left', async () => {
    await show(makeBody({ weight: noWeeks, usualRange: null, bodyFat: noWeeks, change: null }));
    expect(screen.getByRole('radiogroup', { name: 'Periodo' })).toBeInTheDocument();
    expect(within(card('Peso')).getByText('Sin pesajes en este periodo')).toBeInTheDocument();
    expect(within(card('Grasa')).getByText('Sin mediciones en este periodo')).toBeInTheDocument();
    expect(screen.queryByText('Aún no hay datos')).not.toBeInTheDocument();
  });

  it('while it loads says so, under the title and with the place of the four cards', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Cuerpo' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu peso, tu grasa y tu músculo…');
    expect(screen.getByRole('status').querySelectorAll('[data-slot=card]')).toHaveLength(4);
    expect(screen.getByRole('radiogroup', { name: 'Periodo' })).toBeInTheDocument();
  });

  it('the loading cards are not wider than the screen', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    open();
    const cards = [...screen.getByRole('status').querySelectorAll('[data-slot=card]')];
    expect(cards[0].parentElement).toHaveClass('grid', 'grid-cols-1');
    for (const card of cards.slice(0, 2)) {
      expect(card.firstElementChild!.children).toHaveLength(2);
      expect(card.firstElementChild).toHaveClass('justify-between', 'gap-4');
    }
  });

  it('if it fails offers to try again', async () => {
    mockFetch({ status: 500, body: { error: 'INTERNAL' } }, { status: 200, body: makeBody() });
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar tu peso, tu grasa y tu músculo');
    expect(screen.getByRole('radiogroup', { name: 'Periodo' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Peso' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asks for the period of the address', async () => {
    const fetchMock = await show(withComparison(makeBody()), '/cuerpo?periodo=30d&comparar=si');
    expect(fetchMock).toHaveBeenCalledWith('/body?period=30d&compare=previous', expect.anything());
    expect(screen.getByRole('radio', { name: '30 días' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Comparar con los 30 días anteriores' })).toBeChecked();
  });

  it('the old figures stay, in an area with aria-busy, until the new ones arrive', async () => {
    const answer = answerByHand(await show(makeBody()));
    expect(busyArea()).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: '30 días' }));
    expect(screen.getByRole('radio', { name: '30 días' })).toBeChecked();
    expect(busyArea()).toContainElement(card('Peso'));
    expect(card('Peso')).toHaveTextContent('80.1 kg');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await answer('/body?period=30d', makeBody({ weight: [...noWeeks.slice(1), 78.4] }));
    expect(busyArea()).toBeNull();
    expect(card('Peso')).toHaveTextContent('78.4 kg');
  });

  it('the content dims after 300 ms of waiting, by itself', async () => {
    answerByHand(await show(makeBody()));
    await userEvent.click(screen.getByRole('radio', { name: '30 días' }));
    expect(busyArea()).toHaveClass('opacity-60', 'transition-opacity', 'delay-300', 'motion-reduce:duration-0');
  });

  it('the compared dates change with the figures', async () => {
    const withDates = (from: string, to: string) => ({
      ...withComparison(makeBody()),
      comparison: { kind: 'average' as const, beforeRange: { from: '2025-07-21', to: '2025-08-17' }, nowRange: { from, to } },
    });
    const answer = answerByHand(await show(withDates('2025-10-20', '2026-01-18'), '/cuerpo?comparar=si'));
    const dates = (now: string) => screen.queryByText(paragraph(`21 jul al 17 ago 2025 contra ${now}`));
    await userEvent.click(screen.getByRole('radio', { name: '30 días' }));
    expect(dates('20 oct 2025 al 18 ene')).toHaveClass('opacity-60');
    await answer('/body?period=30d&compare=previous', withDates('2026-01-05', '2026-01-18'));
    expect(dates('5 al 18 ene')).not.toHaveClass('opacity-60');
    // Without "Comparar" they go away with the compared figures, not before.
    await userEvent.click(screen.getByRole('switch'));
    expect(dates('5 al 18 ene')).toBeInTheDocument();
    await answer('/body?period=30d', makeBody());
    expect(dates('5 al 18 ene')).not.toBeInTheDocument();
  });

  it('an error replaces the content and "Reintentar" shows the skeleton', async () => {
    const answer = answerByHand(await show(makeBody()));
    await userEvent.click(screen.getByRole('radio', { name: '30 días' }));
    await answer('/body?period=30d', { error: 'INTERNAL' }, 500);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tu peso, tu grasa y tu músculo…');
  });

  it('after two quick changes shows the last one, although its answer arrives first', async () => {
    const answers = new Map<string, (body: Body) => void>();
    const fetchMock = mockFetch({ status: 200, body: makeBody() });
    open();
    await screen.findByRole('heading', { level: 2, name: 'Peso' });
    fetchMock.mockImplementation(
      (url?: unknown) => new Promise((resolve) => answers.set(String(url), (body) => resolve(new Response(JSON.stringify(body), { status: 200 })))),
    );
    await userEvent.click(screen.getByRole('radio', { name: '30 días' }));
    await userEvent.click(screen.getByRole('radio', { name: '7 días' }));
    await act(async () => answers.get('/body?period=7d')!(makeBody({ weight: [...noWeeks.slice(1), 78.4] })));
    await act(async () => answers.get('/body?period=30d')!(makeBody({ weight: [...noWeeks.slice(1), 79.6] })));
    expect(card('Peso')).toHaveTextContent('78.4 kg');
    expect(screen.queryByText(/79\.6/)).not.toBeInTheDocument();
  });

  it('with "Comparar" the figures take the place of the average and of the sentence about body fat', async () => {
    await show(withComparison(makeBody()), '/cuerpo?comparar=si');
    const weight = within(card('Peso'));
    expect(weight.getByText('Cambio').closest('dl')).toHaveTextContent('Antes82.7 kgAhora80.9 kgCambio−1.8 kg');
    expect(weight.getByText('La franja es donde estuviste la mitad de las semanas.')).toBeInTheDocument();
    expect(within(card('Grasa')).getByText('Cambio').closest('dl')).toHaveTextContent('Antes21.8 %Ahora20.5 %Cambio−1.3 puntos');
    expect(screen.queryByText(/Promedio de las/)).not.toBeInTheDocument();
    expect(screen.queryByText(/que hace/)).not.toBeInTheDocument();
  });

  it('with "Comparar" a card without enough data says so, and the other compares', async () => {
    await show(withComparison(makeBody(), { weight: compared(81.2, 80.9), bodyFat: notCompared }), '/cuerpo?comparar=si');
    expect(within(card('Peso')).getByText('Cambio').closest('dl')).toHaveTextContent('−0.3 kg');
    expect(within(card('Grasa')).getByText('Sin datos para comparar')).toBeInTheDocument();
    expect(within(card('Peso')).queryByText('Sin datos para comparar')).not.toBeInTheDocument();
  });

  it('with one week does not repeat its figure as the average', async () => {
    await show(makeBody({ weight: [80.1], bodyFat: [20.1], usualRange: null, change: null }), '/cuerpo?periodo=7d');
    expect(card('Peso')).toHaveTextContent('80.1 kg');
    expect(screen.queryByText(/Promedio de las/)).not.toBeInTheDocument();
  });

  describe('in 7 d', () => {
    const NOTE = 'Una semana es un solo punto. Las cuatro anteriores van en gris para dar contexto.';
    const grey = (name: string) => card(name).querySelectorAll('[data-testid=before]');

    it('draws the week next to the four before, and explains the grey dots once', async () => {
      await show(makeSevenDays(), '/cuerpo?periodo=7d');
      expect(grey('Peso')).toHaveLength(4);
      expect(grey('Grasa')).toHaveLength(4);
      expect(within(card('Peso')).getByText(NOTE)).toBeInTheDocument();
      expect(screen.getAllByText(NOTE)).toHaveLength(1);
      expect(within(card('Composición')).getAllByText('Una sola semana con datos en este periodo')).toHaveLength(2);
      expect(card('Composición')).not.toHaveTextContent(/kg (más|menos)/);
      expect(screen.queryByText(/Promedio de las|franja/)).not.toBeInTheDocument();
    });

    it('without weigh-ins in the week has the empty card, although the weeks before have data', async () => {
      const body = makeSevenDays({ weight: [null] });
      // The last week with data is before the period.
      body.weight.latest = { value: 80.2, weekStart: '2025-10-13', lowConfidence: false };
      await show(body, '/cuerpo?periodo=7d');
      expect(within(card('Peso')).getByText('Sin pesajes en este periodo')).toBeInTheDocument();
      expect(within(card('Peso')).queryByRole('img')).not.toBeInTheDocument();
      expect(within(card('Grasa')).getByText(NOTE)).toBeInTheDocument();
    });

    it('without the weeks before draws the week alone, without the note', async () => {
      const body = makeSevenDays();
      body.weight.context = null;
      body.bodyFat.context = null;
      await show(body, '/cuerpo?periodo=7d');
      expect(grey('Peso')).toHaveLength(0);
      expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
    });
  });

  it('has the composition after the body fat, with the stages under its muscle chart', async () => {
    await show(makeBody({ stages: [{ id: 'a', name: 'Etapa A', kind: 'other', startsOn: '2025-09-01', endsOn: null }] }));
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Peso', 'Grasa', 'Composición', 'Último análisis']);
    expect(card('Composición').querySelectorAll('[data-testid=stage]')).toHaveLength(1);
  });

  it('before any upload of the scale the composition only invites to upload', async () => {
    await show(makeBody({ scaleLatest: null }));
    expect(within(card('Composición')).queryByRole('img')).not.toBeInTheDocument();
    expect(within(card('Composición')).getByRole('link', { name: 'Sube tu CSV de la báscula en Ajustes' })).toBeInTheDocument();
  });

  it('has no latest analysis before any upload of the scale', async () => {
    await show(makeBody({ scaleLatest: null }));
    expect(screen.queryByRole('heading', { level: 2, name: 'Último análisis' })).not.toBeInTheDocument();
  });

  it.each(['/cuerpo?periodo=30d', '/cuerpo?periodo=todo'])('the latest analysis is the same in any period (%s)', async (address) => {
    const rows = () => within(card('Último análisis')).getAllByRole('row').map((row) => row.textContent);
    await show(makeBody());
    const inDefaultPeriod = rows();
    expect(inDefaultPeriod).toHaveLength(8);
    cleanup();
    await show(makeBody({ weight: noWeeks, usualRange: null, bodyFat: noWeeks, change: null }), address);
    expect(rows()).toEqual(inDefaultPeriod);
  });

  it('with "Comparar" the composition has its table', async () => {
    const body = withComparison(makeBody());
    body.composition = { ...body.composition, fatMass: { ...body.composition.fatMass, comparison: compared(17.6, 16.2) } };
    await show(body, '/cuerpo?comparar=si');
    expect(within(card('Composición')).getByRole('table', { name: 'Composición' })).toHaveTextContent('−1.4 kg');
  });

  it('in 7 d the composition draws the weeks before, and explains them only if no card above did', async () => {
    const body = makeSevenDays();
    const before = body.bodyFat.context;
    body.composition = {
      fatMass: { ...body.composition.fatMass, context: before },
      muscleMass: { ...body.composition.muscleMass, context: before },
    };
    const note = 'Una semana es un solo punto. Las cuatro anteriores van en gris para dar contexto.';
    await show(body, '/cuerpo?periodo=7d');
    expect(card('Composición').querySelectorAll('[data-testid=before]')).toHaveLength(8);
    expect(screen.getAllByText(note)).toHaveLength(1);
    document.body.replaceChildren();
    body.weight.context = null;
    body.bodyFat.context = null;
    await show(body, '/cuerpo?periodo=7d');
    expect(within(card('Composición')).getByText(note)).toBeInTheDocument();
  });

  it('takes the week where the CSV starts from the latest analysis', async () => {
    const body = makeBody({ scaleLatest: { ...scaleLatest, muscleMassSince: '2025-12-17' } });
    await show(body);
    expect(within(card('Composición')).getByText(/Tu CSV empieza la semana del 15 dic 2025/)).toBeInTheDocument();
  });

  it.each([
    ['only its fat mass has grey points', 'fatMass', 1],
    ['only its muscle mass has them', 'muscleMass', 1],
    ['its weeks before are all empty', null, 0],
  ] as const)('in 7 d, when no card above explains the grey weeks and %s', async (_, grey, notes) => {
    const body = makeSevenDays();
    const before = body.bodyFat.context!;
    const empty = { ...before, points: before.points.map((point) => ({ ...point, value: null })) };
    body.composition = {
      fatMass: { ...body.composition.fatMass, context: grey === 'fatMass' ? before : empty },
      muscleMass: { ...body.composition.muscleMass, context: grey === 'muscleMass' ? before : empty },
    };
    body.weight.context = null;
    body.bodyFat.context = null;
    await show(body, '/cuerpo?periodo=7d');
    expect(screen.queryAllByText(/Las cuatro anteriores van en gris/)).toHaveLength(notes);
  });

  it('the composition moves with the second card, side by side only', async () => {
    mockWideScreen(true);
    await show(makeBody());
    expect(card('Composición').querySelector('[class*="motion-safe:"]')).not.toBeNull();
  });

  it('in one column the composition is already drawn', async () => {
    await show(makeBody());
    expect(card('Composición').querySelector('[class*="motion-safe:"]')).toBeNull();
  });

  const moving = () => ['Peso', 'Grasa'].map((name) => card(name).querySelectorAll('[class*="motion-safe:"]').length > 0);

  it('in one column moves only the first chart: the other is below the fold', async () => {
    await show(makeBody());
    expect(moving()).toEqual([true, false]);
  });

  it('side by side moves both, and nothing on coming back', async () => {
    mockWideScreen(true);
    mockFetch({ status: 200, body: makeBody() }, { status: 200, body: makeBody() });
    const { unmount } = open();
    await screen.findByRole('heading', { level: 2, name: 'Peso' });
    expect(moving()).toEqual([true, true]);
    unmount();
    open();
    await screen.findByRole('heading', { level: 2, name: 'Peso' });
    expect(moving()).toEqual([false, false]);
  });

  it('the entrance does not run again when the period changes', async () => {
    const answer = answerByHand(await show(makeBody()));
    expect(moving()).toEqual([true, false]);
    await userEvent.click(screen.getByRole('radio', { name: '30 días' }));
    await answer('/body?period=30d', makeBody());
    expect(moving()).toEqual([false, false]);
  });
});

describe('CuerpoScreen, "Ver informe"', () => {
  afterEach(() => vi.unstubAllGlobals());
  const reportButton = () => screen.queryByRole('link', { name: 'Ver informe' });

  it.each(['/cuerpo?periodo=30d', '/cuerpo?periodo=30d&comparar=si'])('in %s opens the report with the same period', async (address) => {
    await show(address.includes('comparar') ? withComparison(makeBody()) : makeBody(), address);
    expect(reportButton()).toHaveAttribute('href', address.replace('/cuerpo', '/informe'));
  });

  it('is there while it loads', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    open();
    expect(reportButton()).toBeInTheDocument();
  });

  it('is there after an error', async () => {
    mockFetch({ status: 500, body: { error: 'INTERNAL' } });
    open();
    await screen.findByRole('alert');
    expect(reportButton()).toBeInTheDocument();
  });

  it('is there over a period without data, and not without any data', async () => {
    await show(makeBody({ weight: noWeeks, usualRange: null, bodyFat: noWeeks, change: null }));
    expect(reportButton()).toBeInTheDocument();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
    mockFetch({ status: 200, body: emptyBody });
    open();
    await screen.findByText('Aún no hay datos');
    expect(reportButton()).not.toBeInTheDocument();
  });

  it('with "Comparar" says the dates of both periods, as the API sends them', async () => {
    const body = withComparison(makeBody());
    const ranges = { beforeRange: { from: '2025-07-21', to: '2025-10-19' }, nowRange: { from: '2025-10-20', to: '2026-01-18' } };
    await show({ ...body, comparison: { kind: 'average', ...ranges } }, '/cuerpo?comparar=si');
    expect(screen.getByText(paragraph('21 jul al 19 oct 2025 contra 20 oct 2025 al 18 ene'))).toBeInTheDocument();
  });
});

describe('CuerpoScreen, dates of your choice', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks the API for them, and its links keep them', async () => {
    const address = '/cuerpo?periodo=fechas&desde=2025-10-01&hasta=2025-12-17&comparar=si';
    const fetchMock = await show(withComparison(makeBody()), address);
    expect(fetchMock).toHaveBeenCalledWith('/body?period=custom&from=2025-10-01&to=2025-12-17&compare=previous', expect.anything());
    expect(screen.getByRole('switch', { name: 'Comparar con las semanas anteriores' })).toBeChecked();
    expect(screen.getByRole('link', { name: 'Ver informe' })).toHaveAttribute('href', address.replace('/cuerpo', '/informe'));
  });

  it('impossible dates are 90 days', async () => {
    const fetchMock = await show(makeBody(), '/cuerpo?periodo=fechas&desde=2025-12-17&hasta=2025-10-01');
    expect(fetchMock).toHaveBeenCalledWith('/body', expect.anything());
    expect(screen.getByRole('radio', { name: '90 días' })).toBeChecked();
  });

  it('choosing dates asks for them', async () => {
    const fetchMock = await show(makeBody());
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(makeBody())));
    await userEvent.click(screen.getByRole('button', { name: 'Elegir fechas' }));
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2025-10-01' } });
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2025-12-17' } });
    await userEvent.click(screen.getByRole('button', { name: 'Ver estas fechas' }));
    expect(fetchMock).toHaveBeenLastCalledWith('/body?period=custom&from=2025-10-01&to=2025-12-17', expect.anything());
    expect(screen.getByRole('button', { name: 'Elegir fechas' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('CuerpoScreen, dates in Todo', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('in Todo starts the dates with the weeks on the screen, and not with those of the period before', async () => {
    const body = makeBody();
    const answer = answerByHand(await show(makeBody()));
    const from = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Elegir fechas' }));
      const { value } = screen.getByLabelText<HTMLInputElement>('Desde');
      await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
      return value;
    };
    await userEvent.click(screen.getByRole('radio', { name: 'Todo' }));
    expect(await from()).toBe('');
    await answer('/body?period=all', body);
    expect(await from()).toBe(body.period.range!.from);
  });
});
