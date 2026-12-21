import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import type { Period } from '@/period';
import { PeriodBar } from './PeriodBar';

const onChange = vi.fn();

/** Keeps the period as a screen does, and tells the test each change. */
function Holder({ first, comparable }: { first: Period; comparable?: boolean }) {
  const [period, setPeriod] = useState(first);
  return (
    <PeriodBar
      period={period}
      comparable={comparable}
      onChange={(next) => {
        onChange(next);
        setPeriod(next);
      }}
    />
  );
}
const show = (first: Period = { option: '90d', compare: false }, comparable?: boolean) => render(<Holder first={first} comparable={comparable} />);
const option = (name: string) => screen.getByRole('radio', { name });
const chosen = () => screen.getAllByRole('radio').filter((item) => item.getAttribute('aria-checked') === 'true').map((item) => item.textContent);
const toggle = () => screen.getByRole('switch');

describe('PeriodBar', () => {
  beforeEach(() => onChange.mockReset());

  it('has the five options in a named group, with one chosen', () => {
    show();
    const group = screen.getByRole('radiogroup', { name: 'Periodo' });
    expect(group).toContainElement(option('7 días'));
    expect(screen.getAllByRole('radio').map((item) => item.textContent)).toEqual(['7 d', '30 d', '90 d', 'Año', 'Todo']);
    expect(screen.getAllByRole('radio').map((item) => item.getAttribute('aria-label'))).toEqual(['7 días', '30 días', '90 días', null, null]);
    expect(chosen()).toEqual(['90 d']);
  });

  it('chooses another option and keeps "Comparar" as it was', async () => {
    show({ option: '90d', compare: true });
    await userEvent.click(option('Año'));
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ option: 'anio', compare: true });
    expect(chosen()).toEqual(['Año']);
    expect(toggle()).toBeChecked();
  });

  it('tapping the chosen option again leaves it chosen', async () => {
    show({ option: '30d', compare: false });
    await userEvent.click(option('30 días'));
    expect(onChange).not.toHaveBeenCalled();
    expect(chosen()).toEqual(['30 d']);
  });

  it('works with the keyboard', async () => {
    show();
    await userEvent.tab();
    expect(option('90 días')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(option('Año')).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(onChange).toHaveBeenLastCalledWith({ option: 'anio', compare: false });
    await userEvent.tab();
    expect(toggle()).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(onChange).toHaveBeenLastCalledWith({ option: 'anio', compare: true });
  });

  it.each<[Period['option'], string]>([
    ['7d', 'Comparar con los 7 días anteriores'],
    ['30d', 'Comparar con los 30 días anteriores'],
    ['90d', 'Comparar con los 90 días anteriores'],
    ['anio', 'Comparar la primera semana con la última'],
    ['todo', 'Comparar la primera semana con la última'],
  ])('in %s the switch says "%s"', (value, text) => {
    show({ option: value, compare: false });
    expect(screen.getByRole('switch', { name: text })).not.toBeChecked();
  });

  it('turns "Comparar" on and off, and keeps the option', async () => {
    show({ option: '7d', compare: false });
    await userEvent.click(screen.getByText('Comparar con los 7 días anteriores'));
    expect(onChange).toHaveBeenLastCalledWith({ option: '7d', compare: true });
    await userEvent.click(toggle());
    expect(onChange).toHaveBeenLastCalledWith({ option: '7d', compare: false });
  });

  it('without comparing has no switch', () => {
    show({ option: 'todo', compare: false }, false);
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.queryByText(/Comparar/)).not.toBeInTheDocument();
    expect(chosen()).toEqual(['Todo']);
  });
});
