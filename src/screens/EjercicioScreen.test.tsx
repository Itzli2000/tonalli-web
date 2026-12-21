import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { Exercise } from '@/api/exercise';
import { makeProgress } from '@/test/exercise';
import { mockFetch, type FakeAnswer } from '@/test/mock-fetch';
import { mockWideScreen } from '@/test/wide-screen';
import { EjercicioScreen } from './EjercicioScreen';

function open(answers: FakeAnswer[], address = '/entrenos/ejercicios/T-1?sesion=A') {
  const fetchMock = mockFetch(...answers);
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
    expect(card('Progresión')).toHaveTextContent('51 kg27 oct');
  });

  it('without any 1RM in 90 days has no figure', async () => {
    await show(makeProgress({ oneRepMax: [null, null], heaviest: [40, 41], recordsAt: [] }));
    expect(within(card('Progresión')).getByText('Sin datos')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Progresión/ })).toBeInTheDocument();
  });

  it('without records in 90 days says how many sessions there are', async () => {
    await show(makeProgress({ oneRepMax: [50, 49], recordsAt: [] }));
    expect(within(card('Progresión')).getByText('2 sesiones en 90 días')).toBeInTheDocument();
    // Said once.
    expect(screen.getAllByText(/en 90 días/)).toHaveLength(1);
    expect(screen.queryByText(/círculos huecos/)).not.toBeInTheDocument();
    expect(screen.queryByText(/siguiente sesión/)).not.toBeInTheDocument();
  });

  it('with one session says that the line comes with the next one', async () => {
    await show(makeProgress({ oneRepMax: [50], recordsAt: [] }));
    expect(within(card('Progresión')).getByText('1 sesión en 90 días')).toBeInTheDocument();
    expect(screen.getByText(/^Con la siguiente sesión verás la línea\. 1RM estimado con Epley/)).toBeInTheDocument();
  });

  it('the tonnage of the last session is the figure of its card', async () => {
    await show(makeProgress({ volume: [1500, 2000, 1900, 1800, 1700, 1650.5] }));
    expect(card('Tonelaje por sesión')).toHaveTextContent('1,650.5 kg');
    expect(within(card('Tonelaje por sesión')).getByText('6 sesiones en 90 días.')).toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(2);
  });

  it('one session that is a record is counted in the singular', async () => {
    await show(makeProgress({ oneRepMax: [50], recordsAt: [0] }));
    expect(within(card('Tonelaje por sesión')).getByText('1 sesión en 90 días.')).toBeInTheDocument();
  });

  it('when the last session has no tonnage, says the day of the figure', async () => {
    await show(makeProgress({ oneRepMax: [50, 51, 52], volume: [900, 950, null], recordsAt: [] }));
    expect(card('Tonelaje por sesión')).toHaveTextContent('950 kg27 oct');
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
    expect(card('Progresión')).toHaveTextContent('Sin sesiones en los últimos 90 días');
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
});
