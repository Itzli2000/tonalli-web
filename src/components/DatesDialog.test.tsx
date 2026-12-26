import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Period } from '@/period';
import { DatesDialog } from './DatesDialog';

const onChoose = vi.fn();
const show = (period: Period, days?: { from: string; to: string } | null) => render(<DatesDialog period={period} days={days} onChoose={onChoose} />);
const calendar = () => screen.getByRole('button', { name: 'Elegir fechas' });
const field = (name: 'Desde' | 'Hasta') => screen.getByLabelText(name);
const setDay = (name: 'Desde' | 'Hasta', day: string) => fireEvent.change(field(name), { target: { value: day } });
const send = () => screen.getByRole('button', { name: 'Ver estas fechas' });

describe('DatesDialog', () => {
  beforeEach(() => {
    onChoose.mockReset();
    // Made-up today in Mexico City: yesterday is 2026-02-28.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-03-01T18:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('opens from a square button, with how dates are compared and both dates up to yesterday', async () => {
    show({ option: '30d', compare: false });
    expect(calendar()).toHaveAttribute('aria-pressed', 'false');
    expect(calendar()).toHaveClass('size-11');
    await userEvent.click(calendar());
    expect(screen.getByRole('dialog', { name: 'Elegir fechas' })).toHaveTextContent(
      'Hasta 31 días, se compara con los mismos días justo antes. Con más, por semanas completas, de lunes a domingo.',
    );
    for (const name of ['Desde', 'Hasta'] as const) {
      expect(field(name)).toHaveAttribute('type', 'date');
      expect(field(name)).toHaveAttribute('max', '2026-02-28');
    }
  });

  it.each<[Period, string, string]>([
    [{ option: '7d', compare: false }, '2026-02-22', '2026-02-28'],
    [{ option: '30d', compare: false }, '2026-01-30', '2026-02-28'],
    [{ option: '90d', compare: true }, '2025-12-01', '2026-02-28'],
    [{ option: 'anio', compare: false }, '2026-01-01', '2026-02-28'],
    [{ option: 'fechas', compare: false, from: '2025-11-05', to: '2026-01-20' }, '2025-11-05', '2026-01-20'],
  ])('starts with the dates of the period on the screen: %o', async (period, from, to) => {
    show(period);
    await userEvent.click(calendar());
    expect(field('Desde')).toHaveValue(from);
    expect(field('Hasta')).toHaveValue(to);
  });

  it('in Todo starts with the days the screen shows, and without them only with yesterday', async () => {
    const { unmount } = show({ option: 'todo', compare: false }, { from: '2024-06-03', to: '2026-02-28' });
    await userEvent.click(calendar());
    expect(field('Desde')).toHaveValue('2024-06-03');
    unmount();
    show({ option: 'todo', compare: false });
    await userEvent.click(calendar());
    expect(field('Desde')).toHaveValue('');
    expect(field('Hasta')).toHaveValue('2026-02-28');
  });

  it('looks chosen with dates of your choice', () => {
    show({ option: 'fechas', compare: false, from: '2025-11-05', to: '2026-01-20' });
    expect(calendar()).toHaveAttribute('aria-pressed', 'true');
  });

  it('sends the dates and keeps "Comparar"', async () => {
    show({ option: '30d', compare: true });
    await userEvent.click(calendar());
    setDay('Desde', '2025-10-01');
    setDay('Hasta', '2025-12-17');
    await userEvent.click(send());
    expect(onChoose).toHaveBeenCalledExactlyOnceWith({ option: 'fechas', compare: true, from: '2025-10-01', to: '2025-12-17' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    ['an empty date', '', '2026-02-10', 'Elige las dos fechas.'],
    ['dates out of order', '2026-02-10', '2026-02-09', 'Desde no puede ser después de Hasta.'],
    ['today or later', '2026-02-10', '2026-03-01', 'Hasta llega como máximo a ayer.'],
    ['more than 1,830 days', '2021-02-24', '2026-02-28', 'Elige como máximo 1,830 días, unos cinco años.'],
  ])('with %s says why, and cannot be sent', async (_, from, to, why) => {
    show({ option: '90d', compare: false });
    await userEvent.click(calendar());
    setDay('Desde', from);
    setDay('Hasta', to);
    expect(screen.getByText(why)).toHaveAttribute('id', field('Hasta').getAttribute('aria-describedby'));
    expect(field('Hasta')).toHaveAttribute('aria-invalid', 'true');
    expect(send()).toBeDisabled();
  });

  it('one day, and exactly 1,830 days, can be sent', async () => {
    show({ option: '90d', compare: false });
    await userEvent.click(calendar());
    setDay('Desde', '2026-02-28');
    setDay('Hasta', '2026-02-28');
    expect(send()).toBeEnabled();
    setDay('Desde', '2021-02-25');
    expect(send()).toBeEnabled();
    expect(field('Hasta')).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('"Cancelar" changes nothing, and opening again starts over', async () => {
    show({ option: '7d', compare: false });
    await userEvent.click(calendar());
    setDay('Desde', '2025-01-01');
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onChoose).not.toHaveBeenCalled();
    await userEvent.click(calendar());
    expect(field('Desde')).toHaveValue('2026-02-22');
  });

  it('works with the keyboard', async () => {
    show({ option: '7d', compare: false });
    calendar().focus();
    await userEvent.keyboard('{Enter}');
    expect(field('Desde')).toHaveFocus();
    await userEvent.tab();
    expect(field('Hasta')).toHaveFocus();
    await userEvent.tab();
    expect(send()).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onChoose).toHaveBeenCalledExactlyOnceWith({ option: 'fechas', compare: false, from: '2026-02-22', to: '2026-02-28' });
  });
});
