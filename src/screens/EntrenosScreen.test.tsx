import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import type { Training } from '@/api/training';
import { mockRoutes } from '../test/mock-fetch';
import { answerByHand, busyArea } from '../test/period';
import { paragraph } from '../test/text';
import { compared, emptyTraining, makeTraining, noMonths } from '../test/training';
import { mockWideScreen } from '../test/wide-screen';
import { hevyRow, makeExercise, makePage, makeWorkout, watchRow } from '../test/workouts';
import { EntrenosScreen } from './EntrenosScreen';

const Address = () => <p data-testid="address">{useLocation().search}</p>;
const open = (search = '') =>
  render(<MemoryRouter initialEntries={[`/entrenos${search}`]}><EntrenosScreen /><Address /></MemoryRouter>);
const address = () => screen.getByTestId('address').textContent;
/** The answers of these made-up sessions, for the ones that open. */
const DETAILS = Object.fromEntries(['A', 'B', 'C'].map((id) => [`/workouts/${id}`, { status: 200, body: makeWorkout(id) }]));
const ok = (body: unknown) => ({ status: 200, body });
async function show(training: Training, page = makePage([hevyRow('A')]), search = '') {
  const fetchMock = mockRoutes({ '/training': ok(training), '/workouts': ok(page), ...DETAILS });
  const view = open(search);
  await screen.findByRole('heading', { level: 2, name: 'Entrenos por mes' });
  return { fetchMock, ...view };
}
const card = (name: string) => screen.getByRole('heading', { level: 2, name }).closest<HTMLElement>('[data-slot=card]')!;

describe('EntrenosScreen', () => {
  beforeEach(() => {
    mockWideScreen(false);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('asks the API with the session cookie', async () => {
    const { fetchMock } = await show(makeTraining());
    for (const url of ['/training', '/workouts']) {
      expect(fetchMock).toHaveBeenCalledWith(url, expect.objectContaining({ credentials: 'include' }));
    }
    expect(screen.getByRole('heading', { level: 1, name: 'Entrenos' })).toBeInTheDocument();
  });

  it('says the total of the current month as the API sends it', async () => {
    const training = makeTraining();
    training.months[5].total = 42;
    await show(training);
    expect(within(card('Entrenos por mes')).getByText('42 en enero')).toBeInTheDocument();
    expect(within(card('Entrenos por mes')).getByText('Las tres filas usan la misma escala.')).toBeInTheDocument();
  });

  it('without data in any month says so only in its card', async () => {
    await show(makeTraining({ counts: noMonths }));
    expect(within(card('Entrenos por mes')).getByText('Sin datos en estos 6 meses')).toBeInTheDocument();
    expect(within(card('Entrenos por mes')).queryByRole('img')).not.toBeInTheDocument();
    expect(within(card('Series por semana')).getAllByRole('progressbar')).toHaveLength(6);
  });

  it('in a period by days the sets are of its days', async () => {
    const training = makeTraining();
    const period: Training['period'] = { ...training.period, key: 'custom', unit: 'day' };
    mockRoutes({ '/training?period=30d': ok({ ...training, period, muscles: { ...training.muscles, weeks: 4, days: 30 } }), '/workouts': ok(makePage([hevyRow('A')])), ...DETAILS });
    open('?periodo=30d');
    expect(await screen.findByText('Promedio de 30 días, por grupo muscular')).toBeInTheDocument();
    cleanup();
    mockRoutes({ '/training?period=30d': ok({ ...training, period, muscles: null }), '/workouts': ok(makePage([hevyRow('A')])), ...DETAILS });
    open('?periodo=30d');
    expect(await screen.findByText('Sin series de Hevy en estos días')).toBeInTheDocument();
  });

  it('without any data shows one message, with a link to Ajustes', async () => {
    mockRoutes({ '/training': ok(emptyTraining), '/workouts': ok(makePage([])) });
    open();
    expect(await screen.findByText('Aún no hay datos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Ajustes' })).toHaveAttribute('href', '/ajustes');
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });

  it('with only a session of today shows it, because months and muscles end yesterday', async () => {
    await show(emptyTraining);
    expect(within(card('Sesiones')).getByText('Sesión A')).toBeInTheDocument();
    expect(screen.queryByText('Aún no hay datos')).not.toBeInTheDocument();
  });

  it('"Ver más" adds the next page after the first one', async () => {
    const training = ok(makeTraining());
    mockRoutes({
      ...DETAILS,
      '/training': training,
      '/workouts': ok(makePage([hevyRow('A')], 'A')),
      '/workouts?after=A': ok(makePage([hevyRow('B')], 'B')),
      '/workouts?after=B': ok(makePage([hevyRow('C')])),
    });
    open();
    for (const name of ['Sesión B', 'Sesión C']) {
      await userEvent.click(await screen.findByRole('button', { name: 'Ver más' }));
      expect(await screen.findByText(name)).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: /Sesión A/, expanded: true })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Sesiones' })).getAllByText(/^Sesión/)).toHaveLength(3);
  });

  it('while it loads says so, under the title', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Entrenos' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando tus entrenos…');
  });

  it.each(['/training', '/workouts'])('if %s fails offers to try again', async (url) => {
    const answers = { '/training': ok(makeTraining()), '/workouts': ok(makePage([])) };
    mockRoutes({ ...answers, [url]: [{ status: 500, body: { error: 'INTERNAL' } }, answers[url as keyof typeof answers]] });
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar tus entrenos');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Entrenos por mes' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  const moving = () =>
    ['Entrenos por mes', 'Series por semana'].map((name) => card(name).querySelector('[class*="motion-safe:"]') !== null);

  it('in one column moves only the first card', async () => {
    await show(makeTraining());
    expect(moving()).toEqual([true, false]);
  });

  it('side by side moves both, and nothing on coming back', async () => {
    mockWideScreen(true);
    const { unmount } = await show(makeTraining());
    expect(moving()).toEqual([true, true]);
    unmount();
    await show(makeTraining());
    expect(moving()).toEqual([false, false]);
  });

  const page = makePage([watchRow('w'), hevyRow('A'), hevyRow('B')]);
  const row = (name: string) => screen.getByRole('button', { name: new RegExp(name) });

  it('on a phone opens the newest session of Hevy in its place', async () => {
    await show(makeTraining(), page);
    expect(row('Sesión A')).toHaveAttribute('aria-expanded', 'true');
    expect(await within(card('Sesiones')).findByText('Press A')).toBeInTheDocument();
    expect(address()).toBe('');
  });

  it('on a phone opens one at a time, keeps it in the address and can close it', async () => {
    await show(makeTraining(), page);
    await userEvent.click(row('Sesión B'));
    expect(await screen.findByText('Press B')).toBeInTheDocument();
    expect(screen.queryByText('Press A')).not.toBeInTheDocument();
    expect(address()).toBe('?sesion=B');
    await userEvent.click(row('Sesión B'));
    expect(screen.queryByText(/^Press/)).not.toBeInTheDocument();
  });

  it('on a desktop shows the open session in its own card and marks its row', async () => {
    mockWideScreen(true);
    await show(makeTraining(), page);
    expect(await screen.findByRole('heading', { level: 2, name: 'Sesión A' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: /Sesión B/ }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Sesión B' })).toBeInTheDocument();
    expect(screen.getByRole('link', { current: true })).toHaveTextContent('Sesión B');
    expect(within(card('Sesiones')).queryByText('Press B')).not.toBeInTheDocument();
    expect(address()).toBe('?sesion=B');
  });

  it.each([false, true])('opening B while A loads never shows A inside B (desktop: %s)', async (wide) => {
    mockWideScreen(wide);
    const answers: Record<string, (response: Response) => void> = {};
    vi.stubGlobal('fetch', vi.fn((url: string) => new Promise<Response>((resolve) => (answers[url] = resolve))));
    const answer = (url: string, body: unknown) => act(async () => answers[url](new Response(JSON.stringify(body))));
    open();
    await answer('/training', makeTraining());
    await answer('/workouts', page);
    await userEvent.click(screen.getByRole(wide ? 'link' : 'button', { name: /Sesión B/ }));
    await answer('/workouts/A', makeWorkout('A'));
    expect(screen.queryByText('Press A')).not.toBeInTheDocument();
    expect(screen.getByText('Cargando la sesión…')).toBeInTheDocument();
    await answer('/workouts/B', makeWorkout('B'));
    expect(screen.getByText('Press B')).toBeInTheDocument();
    // What B shows does not stay while A loads again.
    await userEvent.click(screen.getByRole(wide ? 'link' : 'button', { name: /Sesión A/ }));
    expect(screen.queryByText('Press B')).not.toBeInTheDocument();
  });

  it.each([false, true])('opens the session of the address (desktop: %s)', async (wide) => {
    mockWideScreen(wide);
    await show(makeTraining(), page, '?sesion=B');
    expect(await screen.findByText('Press B')).toBeInTheDocument();
    expect(screen.queryByText('Press A')).not.toBeInTheDocument();
  });

  it.each([false, true])('shows the session of the address also when its page is not loaded (desktop: %s)', async (wide) => {
    mockWideScreen(wide);
    await show(makeTraining(), page, '?sesion=C');
    expect(await screen.findByRole('heading', { level: 2, name: 'Sesión C' })).toBeInTheDocument();
    expect(screen.getByText('Press C')).toBeInTheDocument();
  });

  it.each([false, true])('an address with a session that does not exist keeps the screen (desktop: %s)', async (wide) => {
    mockWideScreen(wide);
    mockRoutes({ '/training': ok(makeTraining()), '/workouts': ok(page), '/workouts/no': { status: 404, body: { error: 'NOT_FOUND' } } });
    open('?sesion=no');
    expect(await screen.findByText('No encontramos esta sesión')).toBeInTheDocument();
    expect(within(card('Sesiones')).getByText('Sesión A')).toBeInTheDocument();
  });

  it('on a desktop without sessions of Hevy has no card to open them', async () => {
    mockWideScreen(true);
    const { fetchMock } = await show(makeTraining(), makePage([watchRow('w')]));
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  const sync = () => userEvent.click(screen.getByRole('button', { name: 'Sincronizar ahora' }));

  it('syncing brings the new sessions, months and detail, and keeps the focus on the button', async () => {
    const before = makeTraining();
    const after = makeTraining();
    after.months[5].total = 43;
    const routes = {
      '/training': [ok(before), ok(after)],
      '/workouts': [ok(page), ok(makePage([hevyRow('C'), ...page.items]))],
      '/sync/hevy': ok({ mode: 'events', workoutsUpserted: 1, workoutsDeleted: 0, pages: 1 }),
    };
    mockRoutes({ ...DETAILS, ...routes, '/workouts/A': [DETAILS['/workouts/A'], ok(makeWorkout('A', { exercises: [makeExercise('Nuevo')] }))] });
    open('?sesion=A');
    await screen.findByText('Press A');
    await sync();
    expect(await screen.findByText('43 en enero')).toBeInTheDocument();
    expect(row('Sesión C')).toBeInTheDocument();
    expect(await screen.findByText('Nuevo')).toBeInTheDocument();
    expect(row('Sesión A')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Sincronizar ahora' })).toHaveFocus();
  });

  it('while the new data arrives, the old one stays', async () => {
    const { fetchMock } = await show(makeTraining(), page);
    await screen.findByText('Press A');
    fetchMock.mockImplementation((url) => (url === '/sync/hevy' ? Promise.resolve(new Response('{}')) : new Promise(() => {})));
    await sync();
    expect(fetchMock).toHaveBeenLastCalledWith('/workouts', expect.anything());
    expect(screen.getByText('Press A')).toBeInTheDocument();
    expect(screen.queryByText(/^Cargando/)).not.toBeInTheDocument();
  });

  it('if the open session cannot be read again after syncing, it stays', async () => {
    mockRoutes({
      '/training': ok(makeTraining()),
      '/workouts': ok(page),
      '/sync/hevy': ok({}),
      '/workouts/A': [DETAILS['/workouts/A'], new Error('offline')],
    });
    open();
    await screen.findByText('Press A');
    await sync();
    await screen.findByText('Hevy está al día');
    expect(screen.getByText('Press A')).toBeInTheDocument();
  });

  it('a page asked before syncing is not added to the new list', async () => {
    let answerMore: (response: Response) => void;
    const answers: Record<string, () => Promise<Response> | Response> = {
      '/training': () => new Response(JSON.stringify(makeTraining())),
      '/workouts': () => new Response(JSON.stringify(makePage([hevyRow('A'), hevyRow('B')], 'B'))),
      '/workouts?after=B': () => new Promise((resolve) => (answerMore = resolve)),
      '/sync/hevy': () => new Response('{}'),
      '/workouts/A': () => new Response(JSON.stringify(makeWorkout('A'))),
      '/workouts/new': () => new Response(JSON.stringify(makeWorkout('new'))),
    };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => answers[url]()));
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Ver más' }));
    answers['/workouts'] = () => new Response(JSON.stringify(makePage([hevyRow('new'), hevyRow('A')], 'A')));
    await sync();
    await screen.findByText('Sesión new');
    await act(async () => answerMore(new Response(JSON.stringify(makePage([hevyRow('C')])))));
    // B is missing between A and C, so C has to wait for its page.
    expect(screen.queryByText('Sesión C')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver más' })).toBeInTheDocument();
  });

  describe('by period', () => {
    const choose = (name: string) => userEvent.click(screen.getByRole('radio', { name }));
    const calls = (fetchMock: ReturnType<typeof vi.fn>, url: string) => fetchMock.mock.calls.filter(([asked]) => asked === url).length;
    const withTotal = (total: number) => {
      const training = makeTraining();
      training.months[5].total = total;
      return training;
    };

    it('asks for the period of the address', async () => {
      const fetchMock = mockRoutes({ '/training?period=30d': ok(makeTraining()), '/workouts': ok(page), ...DETAILS });
      open('?periodo=30d');
      await screen.findByRole('heading', { level: 2, name: 'Entrenos por mes' });
      expect(calls(fetchMock, '/training?period=30d')).toBe(1);
      expect(screen.getByRole('radio', { name: '30 días' })).toHaveAttribute('aria-checked', 'true');
    });

    it('a new period loads the cards again, but not the sessions, which keep their place and the open one', async () => {
      mockWideScreen(true);
      const fetchMock = mockRoutes({
        '/training': ok(withTotal(11)),
        '/training?period=ytd': ok(withTotal(22)),
        '/workouts': ok(page),
        ...DETAILS,
      });
      open('?sesion=B');
      await screen.findByText('11 en enero');
      await screen.findByRole('heading', { level: 2, name: 'Sesión B' });
      await choose('Año');
      expect(await screen.findByText('22 en enero')).toBeInTheDocument();
      expect(calls(fetchMock, '/workouts')).toBe(1);
      expect(calls(fetchMock, '/workouts/B')).toBe(1);
      expect(screen.getByRole('link', { current: true })).toHaveTextContent('Sesión B');
      expect(screen.getByRole('heading', { level: 2, name: 'Sesión B' })).toBeInTheDocument();
      expect(address()).toBe('?sesion=B&periodo=anio');
    });

    it('the old figures stay, in an area with aria-busy, until the new ones arrive, and the sessions are out of it', async () => {
      const { fetchMock } = await show(withTotal(11));
      const answer = answerByHand(fetchMock);
      await choose('7 días');
      expect(busyArea()).toContainElement(card('Entrenos por mes'));
      expect(busyArea()).toContainElement(card('Series por semana'));
      expect(busyArea()).not.toContainElement(card('Sesiones'));
      expect(screen.getByText('11 en enero')).toBeInTheDocument();
      expect(screen.queryByText('Cargando tus entrenos…')).not.toBeInTheDocument();
      await answer('/training?period=7d', withTotal(22));
      expect(busyArea()).toBeNull();
      expect(screen.getByText('22 en enero')).toBeInTheDocument();
    });

    it('the compared dates change with the figures', async () => {
      const withDates = (from: string, to: string) => {
        const training = compared(makeTraining(), 'average');
        return { ...training, comparison: { ...training.comparison!, beforeRange: { from: '2026-01-05', to: '2026-01-11' }, nowRange: { from, to } } };
      };
      mockRoutes({ '/training?compare=previous': ok(withDates('2026-01-12', '2026-01-18')), '/workouts': ok(page), ...DETAILS });
      open('?comparar=si');
      await screen.findByRole('heading', { level: 2, name: 'Entrenos por mes' });
      const answer = answerByHand(vi.mocked(fetch));
      await choose('7 días');
      expect(screen.getByText(/contra 12 al 18 ene/).closest('p')).toHaveClass('opacity-60');
      await answer('/training?period=7d&compare=previous', withDates('2026-01-13', '2026-01-19'));
      expect(screen.getByText(/contra 13 al 19 ene/)).toBeInTheDocument();
    });

    it('the entrance does not run again', async () => {
      const answer = answerByHand((await show(makeTraining())).fetchMock);
      const moving = () => document.querySelectorAll('[class*="motion-safe:"]').length > 0;
      expect(moving()).toBe(true);
      await choose('7 días');
      await answer('/training?period=7d', makeTraining());
      expect(moving()).toBe(false);
    });

    it('an error replaces the content and "Reintentar" shows the skeleton, with the sessions in place', async () => {
      const answer = answerByHand((await show(makeTraining())).fetchMock);
      await choose('7 días');
      await answer('/training?period=7d', { error: 'INTERNAL' }, 500);
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 2, name: 'Entrenos por mes' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
      // Only the two cards of the period: the sessions are not drawn again as blocks.
      expect(screen.getByText('Cargando tus entrenos…').closest('[role=status]')!.querySelectorAll('[data-slot=card]')).toHaveLength(2);
      expect(screen.getByRole('heading', { level: 2, name: 'Sesiones' })).toBeInTheDocument();
    });

    // Review Focus 2.
    it('"Sincronizar ahora" with 30 d loads 30 d again', async () => {
      const after = withTotal(43);
      const fetchMock = mockRoutes({
        '/training?period=30d': [ok(makeTraining()), ok(after)],
        '/workouts': ok(page),
        '/sync/hevy': ok({}),
        ...DETAILS,
      });
      open('?periodo=30d');
      await screen.findByRole('heading', { level: 2, name: 'Entrenos por mes' });
      await sync();
      expect(await screen.findByText('43 en enero')).toBeInTheDocument();
      expect(calls(fetchMock, '/training?period=30d')).toBe(2);
      expect(calls(fetchMock, '/training')).toBe(0);
    });

    it('the answer of the last period chosen wins, although it arrives first', async () => {
      const answers: Record<string, (response: Response) => void> = {};
      const respond = (url: string, body: unknown) => act(async () => answers[url](new Response(JSON.stringify(body))));
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) => {
          if (url === '/training') return Promise.resolve(new Response(JSON.stringify(withTotal(11))));
          if (url === '/workouts') return Promise.resolve(new Response(JSON.stringify(page)));
          if (url.startsWith('/workouts/')) return Promise.resolve(new Response(JSON.stringify(makeWorkout('A'))));
          return new Promise<Response>((resolve) => (answers[url] = resolve));
        }),
      );
      open();
      await screen.findByText('11 en enero');
      await choose('30 días');
      await choose('Año');
      await respond('/training?period=ytd', withTotal(22));
      await respond('/training?period=30d', withTotal(33));
      expect(await screen.findByText('22 en enero')).toBeInTheDocument();
      expect(screen.queryByText('33 en enero')).not.toBeInTheDocument();
    });

    it('a period without sets in any group shows the empty card, not six bars at 0', async () => {
      await show(makeTraining({ weeks: 1, groups: [['back', 0], ['legs', 0], ['chest', 0], ['shoulders', 0], ['arms', 0], ['core', 0]] }));
      const sets = card('Series por semana');
      expect(within(sets).getByText('Sin series de Hevy en estas semanas')).toBeInTheDocument();
      expect(within(sets).queryByRole('progressbar')).not.toBeInTheDocument();
    });

    it('without any data has no period to choose', async () => {
      mockRoutes({ '/training': ok(emptyTraining), '/workouts': ok(makePage([])) });
      open();
      await screen.findByText('Aún no hay datos');
      expect(screen.queryByRole('group', { name: 'Periodo' })).not.toBeInTheDocument();
    });

    it('if a new period fails, "Reintentar" asks for it again and the sessions stay', async () => {
      const fetchMock = mockRoutes({
        '/training': ok(makeTraining()),
        '/training?period=7d': [{ status: 500, body: { error: 'INTERNAL' } }, ok(withTotal(7))],
        '/workouts': ok(page),
        ...DETAILS,
      });
      open();
      await screen.findByRole('heading', { level: 2, name: 'Entrenos por mes' });
      await choose('7 días');
      await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
      expect(await screen.findByText('7 en enero')).toBeInTheDocument();
      expect(calls(fetchMock, '/workouts')).toBe(1);
      expect(screen.getByRole('heading', { level: 2, name: 'Sesiones' })).toBeInTheDocument();
    });
  });

  describe('comparing', () => {
    const table = (name: string) => screen.getByRole('table', { name });
    const rowOf = (name: string, label: string) => within(table(name)).getByRole('row', { name: new RegExp(`^${label} `) });

    it('the workouts table has its three rows under the chart', async () => {
      await show(compared(makeTraining(), 'average'));
      const workouts = table('Entrenos por semana, antes y ahora');
      expect(within(card('Entrenos por mes')).getByRole('table')).toBe(workouts);
      expect(within(workouts).getAllByRole('row').slice(1).map((row) => within(row).getByRole('rowheader').textContent)).toEqual(['Fuerza', 'Cardio', 'Otro']);
      expect(rowOf('Entrenos por semana, antes y ahora', 'Fuerza')).toHaveTextContent('Fuerza32−1');
    });

    it('the sets table has "Todas" first and the groups in the order of the bars', async () => {
      await show(compared(makeTraining(), 'average'));
      const names = within(table('Series por semana, antes y ahora')).getAllByRole('rowheader').map((cell) => cell.textContent);
      expect(names).toEqual(['Todas', 'Espalda', 'Pierna', 'Pecho', 'Hombro', 'Brazo', 'Core']);
      expect(rowOf('Series por semana, antes y ahora', 'Todas')).toHaveTextContent('Todas4836−12');
    });

    it('"Otro" shows only when it comes', async () => {
      const sets: [string, number, number][] = [['all', 10, 12], ['back', 5, 6], ['other', 0, 1]];
      await show(compared(makeTraining({ groups: [['back', 6], ['other', 1]] }), 'average', undefined, sets));
      const names = within(table('Series por semana, antes y ahora')).getAllByRole('rowheader').map((cell) => cell.textContent);
      expect(names).toEqual(['Todas', 'Espalda', 'Otro']);
    });

    it('in "average" the figures of the groups are "Ahora", and the note says why they add up to more', async () => {
      await show(compared(makeTraining(), 'average'));
      const sets = card('Series por semana');
      for (const [name, now] of [['Espalda', '12'], ['Pierna', '9'], ['Pecho', '7.5'], ['Core', '1.5']]) {
        expect(within(rowOf('Series por semana, antes y ahora', name)).getAllByRole('cell')[1]).toHaveTextContent(now);
        expect(within(sets).getByRole('progressbar', { name })).toHaveAttribute('aria-valuetext', `${now} series por semana`);
      }
      expect(within(sets).getByText(/Por eso los grupos suman más que Todas\.$/)).toBeInTheDocument();
      expect(within(sets).queryByText(/dos semanas sueltas/)).not.toBeInTheDocument();
    });

    it('in "first_last" the note says the bars average the weeks and the table compares two single weeks', async () => {
      await show(compared(makeTraining(), 'first_last'));
      expect(
        within(card('Series por semana')).getByText(
          'Las barras son el promedio de las 13 semanas; la tabla compara dos semanas sueltas. Una serie cuenta una vez por grupo: 1 si es el músculo principal, 0.5 si es secundario. Por eso los grupos suman más que Todas.',
        ),
      ).toBeInTheDocument();
      // The columns say their weeks.
      expect(within(table('Entrenos por semana, antes y ahora')).getByRole('columnheader', { name: /Antes/ })).toHaveTextContent('13 al 19 oct');
    });

    it('without comparison there are no tables and the note does not change', async () => {
      await show(makeTraining());
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(within(card('Series por semana')).getByText(/^Una serie cuenta una vez por grupo: 1 si es el músculo principal, 0\.5 si es secundario\.$/)).toBeInTheDocument();
    });

    it('without enough data says so in place of each table', async () => {
      const training = compared(makeTraining(), 'average');
      training.workoutsComparison!.status = 'no_data_to_compare';
      training.setsComparison!.status = 'no_data_to_compare';
      await show(training);
      expect(within(card('Entrenos por mes')).getByText('Sin datos para comparar')).toBeInTheDocument();
      expect(within(card('Series por semana')).getByText('Sin datos para comparar')).toBeInTheDocument();
    });
  });
});


describe('EntrenosScreen, "Ver informe"', () => {
  beforeEach(() => mockWideScreen(false));
  afterEach(() => vi.unstubAllGlobals());
  const reportButton = () => screen.queryByRole('link', { name: 'Ver informe' });

  it('opens the report from Entrenos, and in Todo compares the dates of the comparison', async () => {
    mockRoutes({ '/training?period=all&compare=previous': ok(compared(makeTraining(), 'first_last')), '/workouts': ok(makePage([hevyRow('A')])), ...DETAILS });
    open('?periodo=todo&comparar=si');
    await screen.findByRole('heading', { level: 2, name: 'Entrenos por mes' });
    expect(screen.getByText(paragraph('13 al 19 oct 2025 contra 5 al 11 ene'))).toBeInTheDocument();
    expect(reportButton()).toHaveAttribute('href', '/informe?de=entrenos&periodo=todo&comparar=si');
  });

  it('is there while it loads and after an error', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    const loading = open();
    expect(reportButton()).toBeInTheDocument();
    loading.unmount();
    mockRoutes({ '/training': { status: 500, body: { error: 'INTERNAL' } }, '/workouts': ok(makePage([])) });
    open();
    await screen.findByRole('alert');
    expect(reportButton()).toBeInTheDocument();
  });

  it('is not there without any data', async () => {
    mockRoutes({ '/training': ok(emptyTraining), '/workouts': ok(makePage([])) });
    open();
    await screen.findByText('Aún no hay datos');
    expect(reportButton()).not.toBeInTheDocument();
  });
});

describe('EntrenosScreen, dates in Todo', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('in Todo starts the dates with the weeks on the screen', async () => {
    mockWideScreen(false);
    const training = makeTraining();
    mockRoutes({ '/training?period=all': ok(training), '/workouts': ok(makePage([hevyRow('A')])), ...DETAILS });
    open('?periodo=todo');
    await screen.findByRole('heading', { level: 2, name: 'Entrenos por mes' });
    await userEvent.click(screen.getByRole('button', { name: 'Elegir fechas' }));
    expect(screen.getByLabelText('Desde')).toHaveValue(training.period.range!.from);
  });
});
