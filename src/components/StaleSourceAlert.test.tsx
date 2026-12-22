import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { Home } from '@/api/home';
import { StaleSourceAlert } from './StaleSourceAlert';

// 23:30 on January 15 in Mexico City, already the 16th in UTC.
const NOW = new Date('2026-01-16T05:30:00Z');

function show(source: Home['staleSources'][number]) {
  render(<MemoryRouter><StaleSourceAlert source={source} now={NOW} /></MemoryRouter>);
  return screen.getByRole('link');
}

describe('StaleSourceAlert', () => {
  it.each([
    ['2026-01-14T10:10:00Z', 'ayer a las 4:10'],
    ['2026-01-14T19:05:00Z', 'ayer a las 13:05'],
    ['2026-01-14T07:05:00Z', 'ayer a la 1:05'],
    ['2026-01-12T10:10:00Z', 'el 12 de enero a las 4:10'],
    ['2025-12-20T10:10:00Z', 'el 20 de diciembre de 2025 a las 4:10'],
  ])('says since when Health sends nothing: %s', (lastDataAt, since) => {
    const link = show({ source: 'health', lastDataAt });
    expect(link).toHaveTextContent(`Salud no manda datos desde ${since}`);
    expect(link).toHaveAttribute('href', '/ajustes');
  });

  // Its last workout can be days old because of rest, so that date would mislead.
  it('says that Hevy is not syncing, without the date of the last workout', () => {
    expect(show({ source: 'hevy', lastDataAt: '2026-01-12T10:10:00Z' })).toHaveTextContent(/^Hevy no se está sincronizando$/);
  });

  it('without a date does not make one up', () => {
    expect(show({ source: 'health', lastDataAt: null })).toHaveTextContent(/^Salud no manda datos$/);
  });
});
