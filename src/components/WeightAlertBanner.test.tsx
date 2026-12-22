import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WeightAlertBanner } from './WeightAlertBanner';

// Made-up values.
const alert = { weeksAbove: 4, limitKg: 77.5, since: '2025-12-15' };
const inMexico = (local: string) => new Date(`${local}-06:00`);
const open = (now = inMexico('2026-01-18T23:00:00')) => render(<WeightAlertBanner alert={alert} now={now} />);
const close = () => userEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }));

describe('WeightAlertBanner', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('says the weeks and the limit of the API, and no other figure', () => {
    open();
    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent('Tu promedio semanal lleva 4 semanas arriba de tu límite de 77.5 kg.');
    expect(banner).toHaveTextContent('Revisa tu plan con tu médico.');
    expect(banner.textContent?.match(/\d+(\.\d+)?/g)).toEqual(['4', '77.5']);
  });

  it('once closed tells the screen, which moves the focus', async () => {
    const onClose = vi.fn();
    render(<WeightAlertBanner alert={alert} now={inMexico('2026-01-18T23:00:00')} onClose={onClose} />);
    await close();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes, and stays closed the rest of the week', async () => {
    const { unmount } = open();
    await close();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    unmount();
    open(inMexico('2026-01-18T23:59:00'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('comes back on Monday at 00:01 in Mexico City', async () => {
    const { unmount } = open();
    await close();
    unmount();
    open(inMexico('2026-01-19T00:01:00'));
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('when the browser cannot remember, closes only until the next load', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    const { unmount } = open();
    await close();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    unmount();
    open();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});
