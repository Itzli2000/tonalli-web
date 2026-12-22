import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockRoutes } from '@/test/mock-fetch';
import { makeSources } from '@/test/sources';
import { STAGES } from '@/test/stages';
import { AjustesScreen } from './AjustesScreen';

describe('AjustesScreen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has Fuentes first and in a row of its own, then Hevy and Metas, then Etapas, and the deletion last', async () => {
    mockRoutes({
      '/health': { status: 200, body: { status: 'ok', db: 'up' } },
      '/settings/hevy': { status: 200, body: { configured: false, last4: null, hevyUsername: null } },
      '/settings': { status: 200, body: { sleepGoalMin: 450, stepsGoal: 10000, weightLimitKg: null, theme: 'system', alertWeeks: 3 } },
      '/stages': { status: 200, body: { stages: STAGES } },
      '/sources': { status: 200, body: makeSources() },
    });
    render(<AjustesScreen />);
    await screen.findByText('Mantenimiento');
    const cards = screen.getAllByRole('region');
    expect(cards.map((card) => card.getAttribute('aria-labelledby'))).toEqual(['sources-title', 'hevy-title', 'goals-title', 'stages-title', 'delete-title']);
    const [sources, hevy, goals, stages, deletion] = cards;
    expect(sources.parentElement).not.toBe(hevy.parentElement);
    // The line of the API stays, above the card.
    const api = await screen.findByText('API: en línea · Base de datos: en línea');
    expect(api.compareDocumentPosition(sources) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(goals.parentElement).toBe(hevy.parentElement);
    expect(stages.parentElement).not.toBe(hevy.parentElement);
    expect(stages.compareDocumentPosition(deletion) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // It lives in the profile menu.
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).not.toBeInTheDocument();
  });

  it('stays usable while the scale file uploads', async () => {
    const fetchMock = mockRoutes({
      '/health': { status: 200, body: { status: 'ok', db: 'up' } },
      '/settings/hevy': { status: 200, body: { configured: false, last4: null, hevyUsername: null } },
      '/settings': { status: 200, body: { sleepGoalMin: 450, stepsGoal: 10000, weightLimitKg: null, theme: 'system', alertWeeks: 3 } },
      '/stages': { status: 200, body: { stages: STAGES } },
      '/sources': { status: 200, body: makeSources() },
    });
    const answer = fetchMock.getMockImplementation()!;
    // The upload never answers.
    fetchMock.mockImplementation((url) => (url === '/renpho/csv' ? new Promise<Response>(() => {}) : answer(url)));
    render(<AjustesScreen />);
    await screen.findByText('Mantenimiento');
    await userEvent.upload(await screen.findByLabelText('Archivo CSV de la báscula'), new File(['made,up'], 'made-up.csv', { type: 'text/csv' }));
    expect(screen.getByRole('button', { name: 'Subiendo…' })).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('API key de Hevy'), 'made-up');
    expect(screen.getByLabelText('API key de Hevy')).toHaveValue('made-up');
    await userEvent.click(screen.getByRole('button', { name: 'Agregar etapa' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('loads the sources again after the data is deleted', async () => {
    const fetchMock = mockRoutes({
      '/health': { status: 200, body: { status: 'ok', db: 'up' } },
      '/settings/hevy': { status: 200, body: { configured: false, last4: null, hevyUsername: null } },
      '/settings': { status: 200, body: { sleepGoalMin: 450, stepsGoal: 10000, weightLimitKg: null, theme: 'system', alertWeeks: 3 } },
      '/stages': { status: 200, body: { stages: STAGES } },
      '/sources': [
        { status: 200, body: makeSources() },
        { status: 200, body: makeSources({ health: { state: 'never', lastDataAt: null } }) },
      ],
      '/data': { status: 204 },
    });
    render(<AjustesScreen />);
    expect(await screen.findByText('Báscula')).toBeInTheDocument();
    expect(screen.queryByText('Aún no llega nada de Salud')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Borrar datos de salud' }));
    await userEvent.type(screen.getByLabelText('Escribe BORRAR TODO para confirmar'), 'BORRAR TODO');
    await userEvent.click(screen.getByRole('button', { name: 'Borrar todo' }));

    expect(await screen.findByText('Aún no llega nada de Salud')).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([url]) => url === '/sources')).toHaveLength(2);
    expect(screen.getByText('Tus datos de salud se borraron.')).toBeInTheDocument();
  });

  it('loads the sources again when the answer of the deletion is lost, with the dialog as it was', async () => {
    const fetchMock = mockRoutes({
      '/health': { status: 200, body: { status: 'ok', db: 'up' } },
      '/settings/hevy': { status: 200, body: { configured: false, last4: null, hevyUsername: null } },
      '/settings': { status: 200, body: { sleepGoalMin: 450, stepsGoal: 10000, weightLimitKg: null, theme: 'system', alertWeeks: 3 } },
      '/stages': { status: 200, body: { stages: STAGES } },
      '/sources': [
        { status: 200, body: makeSources() },
        { status: 200, body: makeSources({ health: { state: 'never', lastDataAt: null } }) },
      ],
      '/data': new Error('offline'),
    });
    render(<AjustesScreen />);
    expect(await screen.findByText('Báscula')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Borrar datos de salud' }));
    await userEvent.type(screen.getByLabelText('Escribe BORRAR TODO para confirmar'), 'BORRAR TODO');
    await userEvent.click(screen.getByRole('button', { name: 'Borrar todo' }));

    expect(await screen.findByText('Aún no llega nada de Salud')).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([url]) => url === '/sources')).toHaveLength(2);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('No se pudo confirmar el borrado. Inténtalo de nuevo.');
    expect(screen.getByLabelText('Escribe BORRAR TODO para confirmar')).toHaveValue('BORRAR TODO');
  });
});
