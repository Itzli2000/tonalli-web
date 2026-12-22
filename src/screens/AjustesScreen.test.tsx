import { render, screen } from '@testing-library/react';
import { mockRoutes } from '@/test/mock-fetch';
import { makeSources } from '@/test/sources';
import { STAGES } from '@/test/stages';
import { AjustesScreen } from './AjustesScreen';

describe('AjustesScreen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has Fuentes first and in a row of its own, then Hevy and Metas, then Etapas', async () => {
    mockRoutes({
      '/health': { status: 200, body: { status: 'ok', db: 'up' } },
      '/settings/hevy': { status: 200, body: { configured: false, last4: null, hevyUsername: null } },
      '/settings': { status: 200, body: { sleepGoalMin: 450, stepsGoal: 10000, weightLimitKg: null, theme: 'system' } },
      '/stages': { status: 200, body: { stages: STAGES } },
      '/sources': { status: 200, body: makeSources() },
    });
    render(<AjustesScreen />);
    await screen.findByText('Mantenimiento');
    const cards = screen.getAllByRole('region');
    expect(cards.map((card) => card.getAttribute('aria-labelledby'))).toEqual(['sources-title', 'hevy-title', 'goals-title', 'stages-title']);
    const [sources, hevy, goals, stages] = cards;
    expect(sources.parentElement).not.toBe(hevy.parentElement);
    // The line of the API stays, above the card.
    const api = await screen.findByText('API: en línea · Base de datos: en línea');
    expect(api.compareDocumentPosition(sources) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(goals.parentElement).toBe(hevy.parentElement);
    expect(stages.parentElement).not.toBe(hevy.parentElement);
  });
});
