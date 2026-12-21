import { render as renderAlone, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { mockRoutes } from '@/test/mock-fetch';
import { makeExercise, makeWorkout } from '@/test/workouts';
import { SessionCard, SessionExercises } from './SessionDetail';

const ok = (body: unknown) => ({ status: 200, body });
const NOT_FOUND = { status: 404, body: { error: 'NOT_FOUND', message: '' } };
const render = (session: ReactElement) => renderAlone(session, { wrapper: MemoryRouter });
const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent);

describe('SessionDetail', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-15T18:00:00Z') });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('lists the exercises in order, with their sets, best set and kilos', async () => {
    const fetchMock = mockRoutes({ '/workouts/A': ok(makeWorkout('A')) });
    render(<SessionExercises id="A" synced={0} />);
    await screen.findByText('Press A');
    expect(fetchMock).toHaveBeenCalledWith('/workouts/A', expect.objectContaining({ credentials: 'include' }));
    expect(rows()).toEqual(['Press A4 series, mejor 40 kg × 91,380 kg', 'Remo A4 series, mejor 40 kg × 92,100.5 kg']);
  });

  it('an exercise without kilos, or with only warm-ups, has no empty figures', async () => {
    const best = { weightKg: null, reps: 15, durationS: null, distanceM: null };
    const exercises = [
      makeExercise('Salto', { sets: 1, best, volumeKg: null, hasDetail: false }),
      makeExercise('Calentamiento', { position: 1, sets: 0, best: null, volumeKg: 80 }),
    ];
    mockRoutes({ '/workouts/A': ok(makeWorkout('A', { exercises })) });
    render(<SessionExercises id="A" synced={0} />);
    await screen.findByText('Salto');
    expect(rows()).toEqual(['Salto1 serie, mejor 15 repeticiones', 'CalentamientoSolo calentamiento80 kg']);
  });

  it('the same exercise twice in a session has two rows', async () => {
    const warnings = vi.spyOn(console, 'error');
    const exercises = [makeExercise('Press'), makeExercise('Press', { position: 1 })];
    mockRoutes({ '/workouts/A': ok(makeWorkout('A', { exercises })) });
    render(<SessionExercises id="A" synced={0} />);
    expect(await screen.findAllByText('Press')).toHaveLength(2);
    expect(warnings).not.toHaveBeenCalled();
  });

  it('an exercise with detail is a link that remembers its session', async () => {
    const exercises = [makeExercise('Press', { templateId: 'a/b' }), makeExercise('Plancha', { position: 1, hasDetail: false })];
    mockRoutes({ '/workouts/A%26b': ok(makeWorkout('A&b', { exercises })) });
    render(<SessionExercises id="A&b" synced={0} />);
    expect(await screen.findByRole('link', { name: /^Press/ })).toHaveAttribute('href', '/entrenos/ejercicios/a%2Fb?sesion=A%26b');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('while it loads says so', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    render(<SessionExercises id="A" synced={0} />);
    expect(screen.getByRole('status')).toHaveTextContent('Cargando la sesión…');
  });

  it('if it fails offers to try again', async () => {
    mockRoutes({ '/workouts/A': [new Error('offline'), ok(makeWorkout('A'))] });
    render(<SessionExercises id="A" synced={0} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar esta sesión');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Press A')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('a session that does not exist says so, without trying again', async () => {
    mockRoutes({ '/workouts/no': NOT_FOUND });
    render(<SessionCard id="no" synced={0} />);
    expect(await screen.findByText('No encontramos esta sesión')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('a workout of the watch says it has no exercises', async () => {
    mockRoutes({ '/workouts/w': ok(makeWorkout('w', { title: null, sets: null, volumeKg: null, exercises: [] })) });
    render(<SessionCard id="w" synced={0} />);
    expect(await screen.findByText('Esta sesión no tiene ejercicios')).toBeInTheDocument();
    expect(screen.getByText('Lunes 12, 47 min')).toBeInTheDocument();
    expect(screen.queryByText(/kg/)).not.toBeInTheDocument();
  });

  it('as a card says the name, the day and the total as the API sends it', async () => {
    mockRoutes({ '/workouts/A': ok(makeWorkout('A', { volumeKg: 9999 })) });
    render(<SessionCard id="A" synced={0} />);
    expect(await screen.findByRole('heading', { level: 2, name: 'Sesión A' })).toBeInTheDocument();
    expect(screen.getByText('Lunes 12, 47 min, 14 series')).toBeInTheDocument();
    expect(screen.getByText('9,999')).toBeInTheDocument();
  });
});
