import { render, screen, within } from '@testing-library/react';
import { comparedMetric, makeReport, notComparedMetric } from '../test/report';
import { ReportCards, ReportCardsLoading } from './ReportCards';

const groups = ['Cuerpo', 'Actividad', 'Condición física', 'Entrenos por semana'];
const table = (group: string) => screen.getByRole('table', { name: `${group}: antes, ahora y cambio de cada dato` });
const row = (name: string) => screen.getByRole('rowheader', { name: new RegExp(`^${name}`) }).closest('tr')!;
const cells = (name: string) => within(row(name)).getAllByRole('cell').map((cell) => cell.textContent);

describe('ReportCards', () => {
  it('four tables, one per group', () => {
    render(<ReportCards report={makeReport()} />);
    expect(screen.getAllByRole('table')).toEqual(groups.map(table));
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(groups);
    for (const group of groups) {
      expect(within(table(group)).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Dato', 'Antes', 'Ahora', 'Cambio']);
    }
    expect(groups.map((group) => within(table(group)).getAllByRole('rowheader').length)).toEqual([5, 3, 3, 2]);
  });

  it('writes each metric once, with its cells in the order of the headers', () => {
    render(<ReportCards report={makeReport()} />);
    expect(screen.getAllByText('Peso')).toHaveLength(1);
    expect(cells('Peso')).toEqual(['82.3 kg', '80.9 kg', '−1.4 kg']);
  });

  it('says "Antes" beside the figure, also in a browser without alternative text for CSS content', () => {
    render(<ReportCards report={makeReport()} />);
    // The word is drawn by CSS: jsdom does not draw it, so the test looks for the two rules.
    expect(screen.getByText('82.3 kg')).toHaveClass("before:content-['Antes_']", "supports-[content:'a'/'b']:before:content-['Antes_'/'']");
  });

  it('the badge is the same with a rise, a fall and no change', () => {
    render(<ReportCards report={makeReport({ metrics: { muscleMass: comparedMetric('muscleMass', 40, 40) } })} />);
    const [rise, fall, same] = ['+760', '−1.0', 'Igual'].map((text) => screen.getByText(text));
    expect(rise).toHaveAttribute('data-variant', 'secondary');
    expect(fall.className).toBe(rise.className);
    expect(same.className).toBe(rise.className);
  });

  it('a metric without enough data has one cell in place of its three figures', () => {
    render(<ReportCards report={makeReport({ metrics: { weight: notComparedMetric('weight') } })} />);
    expect(cells('Peso')).toEqual(['Sin datos para comparar']);
    expect(within(row('Peso')).getByRole('cell')).toHaveAttribute('colspan', '3');
  });

  it('while it loads draws the same cards and rows, hidden from a screen reader', () => {
    const { container } = render(<ReportCardsLoading />);
    expect([...container.querySelectorAll('tbody')].map((body) => body.rows.length)).toEqual([5, 3, 3, 2]);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText('Peso')).not.toBeInTheDocument();
  });
});
