import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockFetch } from '../test/mock-fetch';
import { GoalsSettings } from './GoalsSettings';

// Made-up values.
const saved = { sleepGoalMin: 450, stepsGoal: 10000, weightLimitKg: null, alertWeeks: 3, theme: 'system' };

const field = (name: string) => screen.findByLabelText(name);
const save = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
async function replace(name: string, text: string) {
  await userEvent.clear(await field(name));
  if (text) await userEvent.type(await field(name), text);
}
/** The body of the PUT, or undefined when nothing was sent. */
const sent = (fetchMock: ReturnType<typeof mockFetch>) => {
  const call = (fetchMock.mock.calls as unknown as [string, RequestInit][]).find(([, init]) => init?.method === 'PUT');
  return call && { url: call[0], credentials: call[1].credentials, body: JSON.parse(String(call[1].body)) };
};

describe('GoalsSettings', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads the goals in the units people use', async () => {
    mockFetch({ status: 200, body: { ...saved, weightLimitKg: 80.5 } });
    render(<GoalsSettings />);
    expect(await field('Sueño')).toHaveValue('7.5');
    expect(await field('Pasos')).toHaveValue('10,000');
    expect(await field('Límite de peso')).toHaveValue('80.5');
    expect(await field('Semanas para la alerta')).toHaveValue('3');
  });

  it('puts the weeks under the weight limit, with what they mean', async () => {
    mockFetch({ status: 200, body: saved });
    render(<GoalsSettings />);
    const weeks = await field('Semanas para la alerta');
    expect(screen.getAllByRole('textbox').indexOf(weeks)).toBe(3);
    expect(weeks).toHaveAttribute('inputmode', 'numeric');
    expect(weeks).toHaveAccessibleDescription(
      'semanas De 2 a 8. Inicio te avisa cuando tu promedio semanal pasa tu límite esas semanas seguidas.',
    );
  });

  it.each(['1', '9', '2.5', '2,5'])('does not send %s weeks: out of range', async (text) => {
    const fetchMock = mockFetch({ status: 200, body: saved });
    render(<GoalsSettings />);
    await replace('Semanas para la alerta', text);
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('Hay un valor fuera de rango. Revísalo e intenta de nuevo.');
    expect(await field('Semanas para la alerta')).toHaveAttribute('aria-invalid', 'true');
    expect(sent(fetchMock)).toBeUndefined();
  });

  it.each([2, 8])('saves %i weeks with the other goals that changed', async (weeks) => {
    const fetchMock = mockFetch({ status: 200, body: saved }, { status: 200, body: { ...saved, alertWeeks: weeks } });
    render(<GoalsSettings />);
    await replace('Pasos', '8500');
    await replace('Semanas para la alerta', String(weeks));
    await save();
    await screen.findByRole('status');
    expect(sent(fetchMock)?.body).toEqual({ stepsGoal: 8500, alertWeeks: weeks });
  });

  it('saves only what changed and says so', async () => {
    const fetchMock = mockFetch({ status: 200, body: saved }, { status: 200, body: { ...saved, weightLimitKg: 80.5 } });
    render(<GoalsSettings />);
    await replace('Límite de peso', '80.5');
    await save();
    expect(await screen.findByRole('status')).toHaveTextContent('Guardado');
    expect(sent(fetchMock)).toEqual({ url: '/settings', credentials: 'include', body: { weightLimitKg: 80.5 } });
  });

  it.each([
    ['Sueño', '6.75', { sleepGoalMin: 405 }],
    ['Sueño', '6,5', { sleepGoalMin: 390 }],
    ['Pasos', '8,500', { stepsGoal: 8500 }],
    ['Pasos', '8500', { stepsGoal: 8500 }],
    ['Límite de peso', '80,5', { weightLimitKg: 80.5 }],
  ])('reads %s written as %s', async (name, text, body) => {
    const fetchMock = mockFetch({ status: 200, body: saved }, { status: 200, body: saved });
    render(<GoalsSettings />);
    await replace(name, text);
    await save();
    await screen.findByRole('status');
    expect(sent(fetchMock)?.body).toEqual(body);
  });

  it('an empty limit removes it', async () => {
    const fetchMock = mockFetch({ status: 200, body: { ...saved, weightLimitKg: 80.5 } }, { status: 200, body: saved });
    render(<GoalsSettings />);
    await replace('Límite de peso', '');
    await save();
    await screen.findByRole('status');
    expect(sent(fetchMock)?.body).toEqual({ weightLimitKg: null });
  });

  // JSON turns NaN into null, and null removes the limit: a typo must never reach the API.
  it.each([
    ['Límite de peso', 'ochenta'],
    ['Sueño', ''],
    ['Pasos', '10mil'],
    ['Semanas para la alerta', ''],
  ])('does not send %s written as "%s"', async (name, text) => {
    const fetchMock = mockFetch({ status: 200, body: { ...saved, weightLimitKg: 80.5 } });
    render(<GoalsSettings />);
    await replace(name, text);
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent(`Escribe un número en ${name}`);
    expect(await field(name)).toHaveAttribute('aria-invalid', 'true');
    expect(sent(fetchMock)).toBeUndefined();
  });

  it('explains when the API rejects a value, and keeps what was written', async () => {
    mockFetch({ status: 200, body: saved }, { status: 422, body: { error: 'INVALID_PAYLOAD', message: 'weightLimitKg must be…' } });
    render(<GoalsSettings />);
    await replace('Límite de peso', '5000');
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('Hay un valor fuera de rango. Revísalo e intenta de nuevo.');
    expect(await field('Límite de peso')).toHaveValue('5000');
  });

  it('says when the goals cannot be loaded', async () => {
    mockFetch(new TypeError('Failed to fetch'));
    render(<GoalsSettings />);
    expect(await screen.findByText('No se pudieron cargar tus metas')).toBeInTheDocument();
  });

  it('has 44 px fields', async () => {
    mockFetch({ status: 200, body: saved });
    render(<GoalsSettings />);
    for (const name of ['Sueño', 'Pasos', 'Límite de peso', 'Semanas para la alerta']) expect(await field(name)).toHaveClass('h-11');
  });
});
