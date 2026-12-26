import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ComponentProps } from 'react';
import { MemoryRouter } from 'react-router';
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
    expect(screen.getByRole('button', { name: 'Elegir fechas' })).toHaveFocus();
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

type Extra = Pick<ComponentProps<typeof PeriodBar>, 'report' | 'dates' | 'waiting'>;

/** A screen that opens the report: the bar in an address with its period. */
function Screen({ first, ...extra }: { first: Period } & Extra) {
  const [period, setPeriod] = useState(first);
  return <PeriodBar period={period} onChange={setPeriod} {...extra} />;
}
const showIn = (address: string, first: Period, extra: Extra) =>
  render(<MemoryRouter initialEntries={[address]}><Screen first={first} {...extra} /></MemoryRouter>);
const reportButton = () => screen.getByRole('link', { name: 'Ver informe' });
const DATES = { before: { from: '2025-03-03', to: '2025-05-04' }, now: { from: '2025-05-05', to: '2025-07-06' }, asOf: '2025-07-08' };

describe('PeriodBar, "Ver informe"', () => {
  it.each([false, true])('is there with "Comparar" %s, and its link keeps the period and says where it comes from', (compare) => {
    const search = `?periodo=30d${compare ? '&comparar=si' : ''}`;
    showIn(`/actividad${search}`, { option: '30d', compare }, { report: 'actividad' });
    expect(reportButton()).toHaveAttribute('href', `/informe?de=actividad${search.replace('?', '&')}`);
  });

  it('from Cuerpo does not write where it comes from', () => {
    showIn('/cuerpo?periodo=7d', { option: '7d', compare: false }, { report: 'cuerpo' });
    expect(reportButton()).toHaveAttribute('href', '/informe?periodo=7d');
  });

  it('without a screen of the report has no button, as in Ejercicio and in Informe', () => {
    showIn('/ejercicio/x', { option: '90d', compare: false }, {});
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('says the dates of the figures on the screen: those of before "contra" those of now', () => {
    showIn('/cuerpo', { option: '90d', compare: true }, { report: 'cuerpo', dates: DATES });
    const line = reportButton().parentElement!;
    expect(line.children).toHaveLength(2);
    expect(line.firstElementChild).toHaveTextContent(/^3 mar al 4 may contra 5 may al 6 jul$/);
  });

  it('turning "Comparar" off keeps the dates while the compared figures are still there', async () => {
    showIn('/cuerpo', { option: '90d', compare: true }, { report: 'cuerpo', dates: DATES });
    await userEvent.click(screen.getByRole('switch'));
    expect(screen.getByText(/contra/)).toBeInTheDocument();
  });

  it('while a new choice loads the dates dim with the figures, and nothing else does', () => {
    showIn('/cuerpo', { option: '90d', compare: true }, { report: 'cuerpo', dates: DATES, waiting: true });
    expect(reportButton().parentElement!.firstElementChild).toHaveClass('opacity-60', 'delay-300');
    expect(document.querySelectorAll('.opacity-60')).toHaveLength(1);
  });

  it('with "Comparar" on and no dates has only the button', () => {
    showIn('/cuerpo?comparar=si', { option: 'todo', compare: true }, { report: 'cuerpo', dates: null });
    expect(reportButton().parentElement!.children).toHaveLength(1);
  });

  it('from lg does not touch the options over it', () => {
    showIn('/cuerpo', { option: '90d', compare: false }, { report: 'cuerpo' });
    const column = reportButton().parentElement!.parentElement!;
    expect(column).toContainElement(screen.getByRole('radiogroup', { name: 'Periodo' }));
    expect(column).toHaveClass('flex-col', 'lg:gap-3');
  });

  it('keeps the same line when "Comparar" changes, so the cards do not move', async () => {
    showIn('/cuerpo', { option: '90d', compare: false }, { report: 'cuerpo', dates: DATES });
    const line = reportButton().parentElement!;
    expect(line).toHaveClass('min-h-11');
    await userEvent.click(screen.getByRole('switch'));
    expect(reportButton().parentElement).toBe(line);
  });
});


describe('PeriodBar, dates of your choice', () => {
  const FECHAS: Period = { option: 'fechas', compare: false, from: '2025-11-05', to: '2026-01-20' };
  beforeEach(() => onChange.mockReset());

  it('has the calendar button last, next to the options, also without "Comparar"', () => {
    show({ option: '90d', compare: false }, false);
    const calendar = screen.getByRole('button', { name: 'Elegir fechas' });
    expect(calendar.parentElement).toContainElement(screen.getByRole('radiogroup', { name: 'Periodo' }));
    expect(calendar.previousElementSibling).toBe(screen.getByRole('radiogroup', { name: 'Periodo' }));
  });

  it('with your dates no option is chosen, the calendar is, and the switch says weeks', () => {
    show(FECHAS);
    expect(chosen()).toEqual([]);
    expect(screen.getByRole('button', { name: 'Elegir fechas' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('switch', { name: 'Comparar con las semanas anteriores' })).not.toBeChecked();
  });

  it.each([
    ['2026-01-20', '2026-01-20', 'Comparar con el día anterior'],
    ['2026-01-09', '2026-01-20', 'Comparar con los 12 días anteriores'],
    ['2025-12-21', '2026-01-20', 'Comparar con los 31 días anteriores'],
    ['2025-12-20', '2026-01-20', 'Comparar con las semanas anteriores'],
  ])('up to 31 days the switch says how many: %s to %s', (from, to, text) => {
    show({ ...FECHAS, from, to });
    expect(screen.getByRole('switch', { name: text })).toBeInTheDocument();
  });

  it('choosing an option leaves the dates', async () => {
    show({ ...FECHAS, compare: true });
    await userEvent.click(option('30 días'));
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ option: '30d', compare: true });
  });

  it('turning "Comparar" on keeps the dates', async () => {
    show(FECHAS);
    await userEvent.click(toggle());
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...FECHAS, compare: true });
  });
});
