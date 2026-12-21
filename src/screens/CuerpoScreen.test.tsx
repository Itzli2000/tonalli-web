import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { Body } from '@/api/body';
import { makeBody } from '../test/body';
import { mockFetch } from '../test/mock-fetch';
import { CuerpoScreen } from './CuerpoScreen';

const open = () => render(<MemoryRouter><CuerpoScreen /></MemoryRouter>);
async function show(body: Body) {
  const fetchMock = mockFetch({ status: 200, body });
  open();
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

  it('explains the usual range, and not the stages, which are not there yet', async () => {
    await show(makeBody());
    expect(within(card('Peso')).getByText('La franja es donde estuviste la mitad de las semanas.')).toBeInTheDocument();
    expect(screen.queryByText(/etapa/)).not.toBeInTheDocument();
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
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('a card without data says so, without a chart', async () => {
    await show({ ...makeBody({ weight: Array<null>(13).fill(null), usualRange: null }) });
    expect(within(card('Peso')).getByText('Sin pesajes en estas 13 semanas')).toBeInTheDocument();
    expect(within(card('Peso')).queryByRole('img')).not.toBeInTheDocument();
    expect(card('Peso')).not.toHaveTextContent(/NaN|null|Promedio/);
  });
});
