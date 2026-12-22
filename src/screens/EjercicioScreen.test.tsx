import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import type { Exercise } from '@/api/exercise';
import { makeProgress } from '@/test/exercise';
import { mockFetch, type FakeAnswer } from '@/test/mock-fetch';
import { answerByHand, busyArea } from '@/test/period';
import { mockViewTransitions, removeViewTransitions } from '@/test/view-transition';
import { mockWideScreen } from '@/test/wide-screen';
import { EjercicioScreen } from './EjercicioScreen';

function open(answers: FakeAnswer[] | null, address = '/entrenos/ejercicios/T-1?sesion=A') {
  // null keeps the fetch that the test stubbed.
  const fetchMock = answers && mockFetch(...answers);
  render(
    <MemoryRouter initialEntries={[address]}>
      <Routes>
        <Route path="/entrenos/ejercicios/:templateId" element={<EjercicioScreen />} />
      </Routes>
    </MemoryRouter>,
  );
  return fetchMock;
}
async function show(exercise: Exercise, address?: string) {
  const fetchMock = open([{ status: 200, body: exercise }], address);
  await screen.findByRole('heading', { level: 1, name: exercise.title });
  return fetchMock;
}
const card = (name: string) => screen.getByRole('heading', { level: 2, name }).closest<HTMLElement>('[data-slot=card]')!;
const records = () => screen.getAllByRole('term').map((term) => term.parentElement!.textContent);

/** The answer to a period: its key and its days, as the API sends them. */
const inPeriod = (key: Exercise['period']['key'], options: Parameters<typeof makeProgress>[0] = {}, range = { from: '2025-10-18', to: '2026-01-15' }) =>
  makeProgress({ range, period: { key, range, firstDay: null }, ...options });

describe('EjercicioScreen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks for the exercise of the address, with the session cookie', async () => {
    const fetchMock = await show(makeProgress(), '/entrenos/ejercicios/a%2Fb');
    expect(fetchMock).toHaveBeenCalledWith('/exercises/a%2Fb', expect.objectContaining({ credentials: 'include' }));
  });

  it('says the name as it comes and the muscles in Spanish', async () => {
    await show(makeProgress());
    expect(screen.getByText('Pecho. Secundarios: tríceps y hombro')).toBeInTheDocument();
  });

  it('has the three records with their day, and the year when it is another one', async () => {
    await show(makeProgress());
    expect(records()).toEqual(['Mayor peso42.5 kg10 nov 2025', '1RM estimado54.2 kg24 nov 2025', 'Mejor serie40 × 95 ene']);
  });

  it('a record that does not exist says so', async () => {
    await show(makeProgress({ records: { oneRepMax: null, bestSet: null } }));
    expect(records()).toEqual(['Mayor peso42.5 kg10 nov 2025', '1RM estimadoSin datos', 'Mejor serieSin datos']);
  });

  it('the figure of the card is the 1RM of the last session, not the record', async () => {
    await show(makeProgress({ oneRepMax: [50, 60, 55], recordsAt: [1] }));
    expect(card('Progresión')).toHaveTextContent('55 kg');
    expect(within(card('Progresión')).getByText('Los círculos huecos son récords')).toBeInTheDocument();
  });

  it('when the last session has no 1RM, says the day of the figure', async () => {
    await show(makeProgress({ oneRepMax: [50, 51, null], heaviest: [40, 40, 40], recordsAt: [] }));
    expect(card('Progresión')).toHaveTextContent('51 kg27 oct 2025');
  });

  it('without any 1RM in 90 days has no figure', async () => {
    await show(makeProgress({ oneRepMax: [null, null], heaviest: [40, 41], recordsAt: [] }));
    expect(within(card('Progresión')).getByText('Sin datos')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Progresión/ })).toBeInTheDocument();
  });

  it('without records in 90 days says how many sessions there are', async () => {
    await show(makeProgress({ oneRepMax: [50, 49], recordsAt: [] }));
    expect(within(card('Progresión')).getByText('2 sesiones en este periodo')).toBeInTheDocument();
    // Said once.
    expect(screen.getAllByText(/en este periodo/)).toHaveLength(1);
    expect(screen.queryByText(/círculos huecos/)).not.toBeInTheDocument();
    expect(screen.queryByText(/siguiente sesión/)).not.toBeInTheDocument();
  });

  it('with one session says that the line comes with the next one', async () => {
    await show(makeProgress({ oneRepMax: [50], recordsAt: [] }));
    expect(within(card('Progresión')).getByText('1 sesión en este periodo')).toBeInTheDocument();
    expect(screen.getByText(/^Con la siguiente sesión verás la línea\. 1RM estimado con Epley/)).toBeInTheDocument();
  });

  it('the tonnage of the last session is the figure of its card', async () => {
    await show(makeProgress({ volume: [1500, 2000, 1900, 1800, 1700, 1650.5] }));
    expect(card('Tonelaje por sesión')).toHaveTextContent('1,650.5 kg');
    expect(within(card('Tonelaje por sesión')).getByText('6 sesiones en este periodo.')).toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(2);
  });

  it('one session that is a record is counted in the singular', async () => {
    await show(makeProgress({ oneRepMax: [50], recordsAt: [0] }));
    expect(within(card('Tonelaje por sesión')).getByText('1 sesión en este periodo.')).toBeInTheDocument();
  });

  it('when the last session has no tonnage, says the day of the figure', async () => {
    await show(makeProgress({ oneRepMax: [50, 51, 52], volume: [900, 950, null], recordsAt: [] }));
    expect(card('Tonelaje por sesión')).toHaveTextContent('950 kg27 oct 2025');
  });

  it.each([[false, 0], [true, 3]])('with room for two cards: %s, %d bars grow', async (wide, growing) => {
    mockWideScreen(wide);
    await show(makeProgress({ oneRepMax: [50, 51, 52], recordsAt: [] }));
    expect(document.querySelectorAll('[data-testid=bar][class*="animate-"]')).toHaveLength(growing);
  });

  it('without sessions in 90 days has one empty card, with the last day, and the records above', async () => {
    await show(makeProgress({ oneRepMax: [], lastDay: '2025-08-10' }));
    expect(records()).toHaveLength(3);
    expect(document.querySelectorAll('[data-slot=card]')).toHaveLength(1);
    expect(card('Progresión')).toHaveTextContent('Sin sesiones en este periodo');
    expect(screen.getByText('La última fue el 10 de agosto de 2025. Tus récords cuentan todo tu historial.')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('sessions without any weight have no chart', async () => {
    await show(makeProgress({ oneRepMax: [null], heaviest: [null], volume: [null], recordsAt: [] }));
    expect(screen.getAllByText('Sin pesos en estas sesiones')).toHaveLength(2);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it.each([
    ['?sesion=A%26b', '/entrenos?sesion=A%26b'],
    ['', '/entrenos'],
    ['?sesion=A&periodo=anio&comparar=si', '/entrenos?sesion=A&periodo=anio&comparar=si'],
  ])('from "%s" goes back to %s', async (search, href) => {
    await show(makeProgress(), `/entrenos/ejercicios/T-1${search}`);
    expect(screen.getByRole('link', { name: 'Entrenos' })).toHaveAttribute('href', href);
  });

  it('while it loads says so, and can go back', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    render(<MemoryRouter><EjercicioScreen /></MemoryRouter>);
    expect(screen.getByRole('status')).toHaveTextContent('Cargando el ejercicio…');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Entrenos' })).toBeInTheDocument();
  });

  it('an exercise that does not exist says so, without trying again', async () => {
    open([{ status: 404, body: { error: 'NOT_FOUND', message: '' } }]);
    expect(await screen.findByRole('heading', { level: 1, name: 'No encontramos este ejercicio' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Entrenos' })).toHaveAttribute('href', '/entrenos?sesion=A');
  });

  it('if it fails offers to try again', async () => {
    open([new Error('offline'), { status: 200, body: makeProgress() }]);
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar este ejercicio');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Demo Press' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  describe('by period', () => {
    type Answer = (response: Response) => void;
    /** Each address answers what the test says, or waits for it when it says nothing. */
    function serve(answers: Record<string, Exercise>) {
      const waiting: Record<string, Answer> = {};
      const fetchMock = vi.fn((url: string) =>
        url in answers ? Promise.resolve(new Response(JSON.stringify(answers[url]))) : new Promise<Response>((resolve) => (waiting[url] = resolve)),
      );
      vi.stubGlobal('fetch', fetchMock);
      return { fetchMock, waiting };
    }
    const choose = (name: string) => userEvent.click(screen.getByRole('radio', { name }));

    it('asks for the period of the address, without "Comparar"', async () => {
      const { fetchMock } = serve({ '/exercises/T-1?period=all': makeProgress() });
      open(null, '/entrenos/ejercicios/T-1?periodo=todo&comparar=si');
      await screen.findByRole('heading', { level: 1, name: 'Demo Press' });
      expect(fetchMock).toHaveBeenCalledWith('/exercises/T-1?period=all', expect.anything());
      expect(screen.getByRole('radio', { name: 'Todo' })).toHaveAttribute('aria-checked', 'true');
      expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    });

    /** The screen with its 90 days; from then on the test answers each request. */
    async function openByHand(first = makeProgress()) {
      const fetchMock = mockFetch({ status: 200, body: first });
      render(
        <MemoryRouter initialEntries={['/entrenos/ejercicios/T-1']}>
          <Link to="/entrenos/ejercicios/T-1">Primero</Link>
          <Link to="/entrenos/ejercicios/T-2">Otro</Link>
          <Routes>
            <Route path="/entrenos/ejercicios/:templateId" element={<EjercicioScreen />} />
          </Routes>
        </MemoryRouter>,
      );
      await screen.findByRole('heading', { level: 1, name: first.title });
      return answerByHand(fetchMock);
    }

    it('the charts of the old period stay, with aria-busy, until the new ones arrive', async () => {
      const answer = await openByHand();
      expect(busyArea()).toBeNull();
      await choose('Año');
      expect(screen.getByRole('radio', { name: 'Año' })).toHaveAttribute('aria-checked', 'true');
      expect(busyArea()).toContainElement(card('Progresión'));
      expect(busyArea()).toContainElement(card('Tonelaje por sesión'));
      // The title, the selector and the records are not of the period.
      expect(busyArea()).not.toContainElement(screen.getByRole('heading', { level: 1, name: 'Demo Press' }));
      expect(busyArea()).not.toContainElement(screen.getByRole('radio', { name: 'Año' }));
      expect(busyArea()).not.toContainElement(screen.getAllByRole('term')[0]);
      expect(screen.queryByText('Cargando el ejercicio…')).not.toBeInTheDocument();
      expect(card('Tonelaje por sesión')).toHaveTextContent('6 sesiones en este periodo');
      await answer('/exercises/T-1?period=ytd', inPeriod('ytd', { oneRepMax: [50, 49], recordsAt: [] }));
      expect(busyArea()).toBeNull();
      expect(within(card('Progresión')).getByText('2 sesiones en este periodo')).toBeInTheDocument();
      expect(records()).toHaveLength(3);
    });

    it('fades to the charts of the new period, which do not enter again', async () => {
      const transitions = mockViewTransitions();
      try {
        // A wide screen, without reduced motion.
        vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }));
        const answer = await openByHand();
        expect(transitions).toHaveLength(0);
        await choose('Año');
        await answer('/exercises/T-1?period=ytd', inPeriod('ytd', { oneRepMax: [50, 49], recordsAt: [] }));
        expect(transitions).toHaveLength(1);
        act(() => transitions[0].update());
        expect(within(card('Progresión')).getByText('2 sesiones en este periodo')).toBeInTheDocument();
        expect(document.querySelectorAll('[data-testid=bar][class*="animate-"]')).toHaveLength(0);
        await transitions[0].finish();
      } finally {
        removeViewTransitions();
      }
    });

    it('the text without sessions names the period of the data, not the one just chosen', async () => {
      const answer = await openByHand(makeProgress({ oneRepMax: [], lastDay: '2025-08-10' }));
      expect(within(card('Progresión')).getByText('Últimos 90 días')).toBeInTheDocument();
      await choose('7 días');
      expect(within(card('Progresión')).getByText('Últimos 90 días')).toBeInTheDocument();
      await answer('/exercises/T-1?period=7d', inPeriod('7d', { oneRepMax: [], lastDay: '2025-08-10' }));
      expect(within(card('Progresión')).getByText('Últimos 7 días')).toBeInTheDocument();
    });

    it('going to another exercise starts from the skeleton', async () => {
      const answer = await openByHand();
      await choose('Año');
      await userEvent.click(screen.getByRole('link', { name: 'Otro' }));
      expect(screen.getByRole('heading', { level: 1, name: 'Cargando el ejercicio…' })).toBeInTheDocument();
      expect(screen.queryByRole('term')).not.toBeInTheDocument();
      // The late answer of the exercise left behind.
      await answer('/exercises/T-1?period=ytd', inPeriod('ytd'));
      expect(screen.getByRole('heading', { level: 1, name: 'Cargando el ejercicio…' })).toBeInTheDocument();
      await answer('/exercises/T-2', makeProgress({ templateId: 'T-2', title: 'Demo Row' }));
      expect(screen.getByRole('heading', { level: 1, name: 'Demo Row' })).toBeInTheDocument();
    });

    it('coming back to the first exercise asks for it again and shows its own content', async () => {
      const answer = await openByHand();
      await userEvent.click(screen.getByRole('link', { name: 'Otro' }));
      await answer('/exercises/T-2', makeProgress({ templateId: 'T-2', title: 'Demo Row', oneRepMax: [80, 81], recordsAt: [] }));
      expect(within(card('Progresión')).getByText('2 sesiones en este periodo')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('link', { name: 'Primero' }));
      expect(screen.getByRole('heading', { level: 1, name: 'Cargando el ejercicio…' })).toBeInTheDocument();
      expect(screen.queryByRole('term')).not.toBeInTheDocument();
      await answer('/exercises/T-1', makeProgress({ oneRepMax: [50, 51, 52], recordsAt: [] }));
      expect(screen.getByRole('heading', { level: 1, name: 'Demo Press' })).toBeInTheDocument();
      expect(card('Progresión')).toHaveTextContent('52 kg');
      expect(within(card('Progresión')).getByText('3 sesiones en este periodo')).toBeInTheDocument();
    });

    it('an unknown exercise still says so', async () => {
      const answer = await openByHand();
      await choose('Año');
      await answer('/exercises/T-1?period=ytd', { error: 'NOT_FOUND', message: '' }, 404);
      expect(screen.getByRole('heading', { level: 1, name: 'No encontramos este ejercicio' })).toBeInTheDocument();
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('a period that fails replaces the screen, and "Reintentar" keeps the title over the skeleton of the charts', async () => {
      const answer = await openByHand();
      await choose('Año');
      await answer('/exercises/T-1?period=ytd', {}, 500);
      expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cargar este ejercicio');
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
      expect(screen.getByRole('heading', { level: 1, name: 'Demo Press' })).toBeInTheDocument();
      expect(records()).toHaveLength(3);
      expect(screen.getByText('Cargando el ejercicio…').closest('[role=status]')!.querySelectorAll('[data-slot=card]')).toHaveLength(2);
      await answer('/exercises/T-1?period=ytd', inPeriod('ytd', { oneRepMax: [50, 49], recordsAt: [] }));
      expect(within(card('Progresión')).getByText('2 sesiones en este periodo')).toBeInTheDocument();
    });

    it('the answer of the last period chosen wins', async () => {
      const { waiting } = serve({ '/exercises/T-1': makeProgress() });
      open(null, '/entrenos/ejercicios/T-1');
      await screen.findByRole('heading', { level: 1, name: 'Demo Press' });
      await choose('30 días');
      await choose('Año');
      await act(async () => waiting['/exercises/T-1?period=ytd'](new Response(JSON.stringify(makeProgress({ oneRepMax: [50, 49], recordsAt: [] })))));
      await act(async () => waiting['/exercises/T-1?period=30d'](new Response(JSON.stringify(makeProgress({ oneRepMax: [50], recordsAt: [] })))));
      expect(within(card('Progresión')).getByText('2 sesiones en este periodo')).toBeInTheDocument();
    });

    it('an empty period of your dates names them, as the API sends them', async () => {
      serve({ '/exercises/T-1?period=custom&from=2025-10-18&to=2026-01-15': inPeriod('custom', { oneRepMax: [], lastDay: '2025-08-10' }) });
      open(null, '/entrenos/ejercicios/T-1?periodo=fechas&desde=2025-10-18&hasta=2026-01-15');
      expect(await screen.findByText('Sin sesiones en este periodo')).toBeInTheDocument();
      expect(within(card('Progresión')).getByText('Del 18 de octubre al 15 de enero')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Elegir fechas' })).toHaveAttribute('aria-pressed', 'true');
    });

    it('an empty period names its days', async () => {
      serve({ '/exercises/T-1?period=7d': inPeriod('7d', { oneRepMax: [], lastDay: '2026-01-05' }) });
      open(null, '/entrenos/ejercicios/T-1?periodo=7d');
      expect(await within(await screen.findByRole('heading', { level: 2, name: 'Progresión' }).then((h) => h.closest<HTMLElement>('[data-slot=card]')!)).findByText('Últimos 7 días')).toBeInTheDocument();
    });

    it('an empty period says the day of the last session', async () => {
      serve({ '/exercises/T-1?period=7d': inPeriod('7d', { oneRepMax: [], lastDay: '2026-01-05' }) });
      open(null, '/entrenos/ejercicios/T-1?periodo=7d');
      expect(await screen.findByText('Sin sesiones en este periodo')).toBeInTheDocument();
      expect(screen.getByText('La última fue el 5 de enero. Tus récords cuentan todo tu historial.')).toBeInTheDocument();
    });

    it('150 sessions in Todo draw one mark per month, as B3', async () => {
      await show(manySessions(), '/entrenos/ejercicios/T-1?periodo=todo');
      const progress = card('Progresión');
      expect(within(progress).getByText('Lo mejor de cada mes. Los círculos huecos son récords')).toBeInTheDocument();
      expect(progress).toHaveTextContent('60 kgen diciembre');
      expect(within(progress).getByRole('img')).toHaveAccessibleName(/^Progresión en 21 meses, de marzo de 2025 a diciembre\./);
      const tonnage = card('Tonelaje por sesión');
      expect(within(tonnage).getByText('Peso × repeticiones, promedio de las sesiones de cada mes')).toBeInTheDocument();
      expect(within(tonnage).getByText('150 sesiones desde el 10 mar 2025. Sin sesiones en agosto de 2025.')).toBeInTheDocument();
      // A month without sessions leaves its space: 21 bars in 22 months.
      const xs = within(tonnage).getAllByTestId('bar').map((bar) => Number(bar.getAttribute('x')));
      expect(xs).toHaveLength(21);
      // July to September is two steps.
      expect(xs[5] - xs[4]).toBeCloseTo(2 * (xs[4] - xs[3]));
    });
  });
});

/** Made-up: 150 sessions from March 2025 to December 2026, none in August 2025, as months. */
function manySessions(): Exercise {
  const months = Array.from({ length: 22 }, (_, i) => new Date(Date.UTC(2025, 2 + i, 1)).toISOString().slice(0, 7)).filter((month) => month !== '2025-08');
  const base = makeProgress({ oneRepMax: Array<number>(150).fill(50), recordsAt: [], every: 4 });
  return {
    ...base,
    range: { from: '2025-03-10', to: '2026-12-20' },
    period: { key: 'all', range: { from: '2025-03-10', to: '2026-12-20' }, firstDay: '2025-03-10' },
    sessions: base.sessions.map((session, i) => ({ ...session, day: i === 0 ? '2025-03-10' : session.day })),
    points: months.map((month, i) => ({
      unit: 'month',
      from: i === 0 ? '2025-03-10' : `${month}-01`,
      to: `${month}-28`,
      oneRepMaxKg: 45 + (i * 15) / 20,
      heaviestKg: 35 + i / 2,
      volumeKg: 900 + i * 10,
      isRecord: i % 4 === 1,
    })),
  };
}

