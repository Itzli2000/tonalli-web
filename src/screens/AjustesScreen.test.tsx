import { render, screen } from '@testing-library/react';
import { mockRoutes } from '@/test/mock-fetch';
import { STAGES } from '@/test/stages';
import { AjustesScreen } from './AjustesScreen';

describe('AjustesScreen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has Etapas after Hevy and Metas, in a row of its own', async () => {
    mockRoutes({
      '/health': { status: 200, body: { status: 'ok', db: 'ok' } },
      '/settings/hevy': { status: 200, body: { configured: false, last4: null, hevyUsername: null } },
      '/settings': { status: 200, body: { sleepGoalMin: 450, stepsGoal: 10000, weightLimitKg: null, theme: 'system' } },
      '/stages': { status: 200, body: { stages: STAGES } },
    });
    render(<AjustesScreen />);
    await screen.findByText('Mantenimiento');
    const cards = screen.getAllByRole('region');
    expect(cards.map((card) => card.getAttribute('aria-labelledby'))).toEqual(['hevy-title', 'goals-title', 'stages-title']);
    const [hevy, goals, stages] = cards;
    expect(goals.parentElement).toBe(hevy.parentElement);
    expect(stages.parentElement).not.toBe(hevy.parentElement);
  });
});
