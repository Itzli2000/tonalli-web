import { render, screen } from '@testing-library/react';
import type { Report } from '@/api/report';
import { FIRST_WEEK } from '@/period';
import { makeReport } from '../test/report';
import { makeStage } from '../test/stages';
import { StagePicker } from './StagePicker';

const stages = [
  makeStage({ id: 'c', name: 'Etapa C', startsOn: '2026-09-07' }),
  makeStage({ id: 'b', name: 'Etapa B', startsOn: '2026-05-11', endsOn: '2026-08-30' }),
  makeStage({ id: 'a', name: 'Etapa A', startsOn: '2026-02-02', endsOn: '2026-05-03' }),
];
/** A report of these two stages, as the API answers: against the first week, both sides have the same one. */
const reportOf = (before: string, now: string, weeks: [number, number]): Report => {
  const side = (id: string, count: number) => ({ range: { from: '2026-02-02', to: '2026-02-08' }, weeks: count, stage: stages.find((stage) => stage.id === id)! });
  return { ...makeReport(), before: side(before, weeks[0]), now: side(now, weeks[1]) };
};
const picker = (before: string, report: Report | null, now = 'c') => (
  <StagePicker stages={stages} choice={{ before, now }} onChange={() => {}} report={report} today="2026-12-21" />
);
/** The two lines under a list. */
const lines = (name: string) =>
  [...screen.getByRole('combobox', { name }).parentElement!.querySelectorAll('p')].map((line) => line.textContent);

describe('StagePicker', () => {
  it('says the dates and, in their own line, the weeks', () => {
    render(picker('b', reportOf('b', 'c', [16, 1])));
    expect(lines('Antes')).toEqual(['11 may al 30 ago', '16 semanas']);
    expect(lines('Ahora')).toEqual(['7 sep a hoy', '1 semana']);
  });

  it('while there is no report it has the dates, and keeps the room of the weeks', () => {
    render(picker('b', null));
    expect(lines('Antes')).toEqual(['11 may al 30 ago', '']);
    for (const line of screen.getByRole('combobox', { name: 'Antes' }).parentElement!.querySelectorAll('p')) {
      expect(line).toHaveClass('min-h-[1.5em]');
    }
  });

  it('with the report of another choice, the dates are the new ones and no weeks are shown', () => {
    const { rerender } = render(picker('b', reportOf('b', 'c', [16, 15])));
    rerender(picker('a', reportOf('b', 'c', [16, 15])));
    expect(lines('Antes')).toEqual(['2 feb al 3 may', '']);
    expect(lines('Ahora')).toEqual(['7 sep a hoy', '']);
    rerender(picker('a', reportOf('a', 'c', [13, 15])));
    expect(lines('Antes')).toEqual(['2 feb al 3 may', '13 semanas']);
  });

  it('the first week waits for its own report, also with that of two stages', () => {
    const { rerender } = render(picker(FIRST_WEEK, reportOf('b', 'c', [16, 15])));
    expect(lines('Antes')).toEqual(['', '']);
    expect(lines('Ahora')).toEqual(['7 sep a hoy', '']);
    rerender(picker(FIRST_WEEK, reportOf('c', 'c', [1, 1])));
    expect(lines('Antes')).toEqual(['2 al 8 feb', '1 semana']);
  });

  it('two stages wait for their own report, also with that of a first week', () => {
    render(picker('b', reportOf('c', 'c', [1, 1])));
    expect(lines('Antes')).toEqual(['11 may al 30 ago', '']);
    expect(lines('Ahora')).toEqual(['7 sep a hoy', '']);
  });

  it('on a phone the field gives its room to the name, so the first week is read in full in two lines', () => {
    render(picker(FIRST_WEEK, null));
    const before = screen.getByRole('combobox', { name: 'Antes' });
    expect(before).toHaveTextContent('Primera semana de la misma etapa');
    // At 375 px "de la misma etapa" needs 121 px, and the default padding and gap leave 106.
    expect(before).toHaveClass('max-lg:gap-1', 'max-lg:pr-1', 'max-lg:pl-2');
    expect(before).toHaveClass('px-3', 'gap-2', 'data-[size=default]:min-h-11');
  });

  it('the first week has up to four lines, for a larger font, and the name of a stage only two', () => {
    render(picker(FIRST_WEEK, null));
    const [two, four] = [2, 4].map((lines) => `*:data-[slot=select-value]:line-clamp-${lines}`);
    expect(screen.getByRole('combobox', { name: 'Antes' })).toHaveClass(four);
    expect(screen.getByRole('combobox', { name: 'Antes' })).not.toHaveClass(two);
    expect(screen.getByRole('combobox', { name: 'Ahora' })).toHaveClass(two);
    expect(screen.getByRole('combobox', { name: 'Ahora' })).not.toHaveClass(four);
  });
});
