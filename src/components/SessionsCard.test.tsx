import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import type { WorkoutPage } from '@/api/workouts';
import { mockRoutes } from '@/test/mock-fetch';
import { makeTraining } from '@/test/training';
import { mockWideScreen } from '@/test/wide-screen';
import { hevyRow, makePage, watchRow } from '@/test/workouts';
import { SessionsCard } from './SessionsCard';

/** Adds the pages as the screen does. */
function Holder({ first }: { first: WorkoutPage }) {
  const [page, setPage] = useState(first);
  return <SessionsCard sessions={page} onMore={(next) => setPage({ ...next, items: [...page.items, ...next.items] })} openId="" onOpen={() => {}} hevy={makeTraining().hevy} onSynced={async () => {}} synced={0} />;
}
const show = (page: WorkoutPage) => render(<Holder first={page} />, { wrapper: MemoryRouter });
const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent);
const more = () => screen.getByRole('button', { name: 'Ver más' });

describe.each([
  ['a phone', false],
  ['a desktop', true],
])('SessionsCard on %s', (_, wide) => {
  beforeEach(() => {
    mockWideScreen(wide);
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-16T05:30:00Z') });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('a session of Hevy says its name, day, minutes and sets', () => {
    show(makePage([hevyRow('A', { durationMin: 61, sets: 14 })]));
    expect(rows()).toEqual(['Sesión ALunes 12, 61 min, 14 seriesHevy']);
  });

  it('at 23:30 in Mexico City today is still that day', () => {
    show(makePage([hevyRow('A', { day: '2026-01-15', sets: 1 })]));
    expect(screen.getByText('Hoy, 47 min, 1 serie')).toBeInTheDocument();
  });

  it('a workout of the watch says its activity, minutes and calories', () => {
    show(makePage([watchRow('w', { activeKcal: 1140 }), watchRow('v', { activityType: 'made_up_sport', activeKcal: null })]));
    expect(rows()).toEqual(['CaminataMartes 13, 33 min, 1,140 kcalReloj', 'Otro entrenoMartes 13, 33 minReloj']);
  });

  it('says where each session comes from', () => {
    show(makePage([hevyRow('A', { source: 'hevy_and_watch' }), hevyRow('B'), watchRow('w')]));
    expect([...document.querySelectorAll('[data-slot=badge]')].map((badge) => badge.textContent)).toEqual(['Hevy y reloj', 'Hevy', 'Reloj']);
  });

  it('a session of Hevy without a name says its activity', () => {
    show(makePage([hevyRow('A', { title: null })]));
    expect(screen.getByText('Fuerza')).toBeInTheDocument();
  });

  it('without sessions says so', () => {
    show(makePage([]));
    expect(screen.getByText('Aún no hay sesiones')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver más' })).not.toBeInTheDocument();
  });

  it('a workout of the watch cannot be opened', () => {
    show(makePage([watchRow('w'), hevyRow('A')]));
    const control = wide ? 'link' : 'button';
    expect(within(screen.getByRole('list')).getAllByRole(control)).toHaveLength(1);
    expect(screen.getByRole(control, { name: /Sesión A/ })).toBeInTheDocument();
  });

  it('"Ver más" adds the next rows, takes the focus to the first of them and leaves at the end', async () => {
    const fetchMock = mockRoutes({ '/workouts?after=B': { status: 200, body: makePage([hevyRow('C'), hevyRow('D')]) } });
    show(makePage([hevyRow('A'), hevyRow('B')], 'B'));
    await userEvent.click(more());
    expect(fetchMock).toHaveBeenCalledWith('/workouts?after=B', expect.objectContaining({ credentials: 'include' }));
    expect(rows()).toHaveLength(4);
    expect(screen.getByText('Sesión C').closest('[role=listitem]')).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Ver más' })).not.toBeInTheDocument();
  });

  it('while more rows load says so and does not ask twice', async () => {
    let answer: (response: Response) => void;
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => (answer = resolve)));
    vi.stubGlobal('fetch', fetchMock);
    show(makePage([hevyRow('A')], 'A'));
    await userEvent.click(more());
    const button = screen.getByRole('button', { name: 'Cargando…' });
    await userEvent.click(button);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute('aria-disabled', 'true');
    // A disabled button would lose the focus, and the keyboard its place.
    expect(button).toHaveFocus();
    await act(async () => answer(new Response(JSON.stringify(makePage([hevyRow('B')], 'B')))));
    expect(more()).toBeInTheDocument();
  });

  it('if "Ver más" fails the rows stay and it can be tried again', async () => {
    mockRoutes({ '/workouts?after=A': [new Error('offline'), { status: 200, body: makePage([hevyRow('B')]) }] });
    show(makePage([hevyRow('A')], 'A'));
    await userEvent.click(more());
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar más sesiones');
    expect(rows()).toHaveLength(1);
    await userEvent.click(more());
    expect(rows()).toHaveLength(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('the title and the list are named', () => {
    show(makePage([hevyRow('A')]));
    expect(within(screen.getByRole('list', { name: 'Sesiones' })).getByText('Sesión A')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Sesiones' })).toBeInTheDocument();
  });
});
