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

  describe('start and end of each stage', () => {
    const explanation = 'Cada cifra es el promedio de la etapa. Inicio → fin compara su primera y su última semana.';
    const both = { before: { start: 74.3, end: 72.6 }, now: { start: 72.8, end: 73 } };
    const withStartEnd = (startEnd: ReturnType<typeof comparedMetric>['startEnd']) =>
      makeReport({ metrics: { weight: { ...comparedMetric('weight', 73.4, 72.9), startEnd } } });
    const startEnd = () => within(row('Peso')).queryAllByRole('cell')[3];

    it('between two stages each Cuerpo metric adds its start and end', () => {
      render(<ReportCards report={withStartEnd(both)} />);
      expect(within(table('Cuerpo')).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Dato', 'Antes', 'Ahora', 'Cambio', 'Inicio y fin de cada etapa']);
      expect(within(table('Actividad')).getAllByRole('columnheader')).toHaveLength(4);
      // The arrow is for the eye, and "a" for a screen reader.
      expect(startEnd()).toHaveAccessibleName('antes 74.3 a 72.6 ahora 72.8 a 73.0');
      expect(startEnd()).toHaveTextContent('Inicio → fin: antes 74.3 →a 72.6 ahora 72.8 →a 73.0');
    });

    it('a side without start and end is left out', () => {
      const { rerender } = render(<ReportCards report={withStartEnd({ ...both, before: null })} />);
      expect(startEnd()).toHaveAccessibleName('ahora 72.8 a 73.0');
      rerender(<ReportCards report={withStartEnd({ ...both, now: null })} />);
      expect(startEnd()).toHaveAccessibleName('antes 74.3 a 72.6');
    });

    it('a metric with neither side has no line, and the others keep theirs', () => {
      const report = withStartEnd(both);
      render(<ReportCards report={{ ...report, metrics: report.metrics.map((metric) => (metric.key === 'bodyFat' ? { ...metric, startEnd: { before: null, now: null } } : metric)) }} />);
      expect(within(row('Grasa corporal')).getAllByRole('cell')).toHaveLength(3);
      expect(startEnd()).toBeInTheDocument();
    });

    it.each([['by period or against the first week', null], ['without any side', { before: null, now: null }]])('%s there is no line, column or explanation', (_, none) => {
      render(<ReportCards report={withStartEnd(none)} />);
      expect(within(table('Cuerpo')).getAllByRole('columnheader')).toHaveLength(4);
      expect(within(row('Peso')).getAllByRole('cell')).toHaveLength(3);
      expect(screen.queryByText(explanation)).not.toBeInTheDocument();
      expect(document.body).not.toHaveTextContent('Inicio');
    });

    it('the explanation is said once, in the card of Cuerpo', () => {
      const report = withStartEnd(both);
      render(<ReportCards report={{ ...report, metrics: report.metrics.map((metric) => (metric.key === 'bodyFat' ? { ...metric, startEnd: both } : metric)) }} />);
      expect(screen.getAllByText(explanation)).toHaveLength(1);
      expect(screen.getByText(explanation).closest('[data-slot=card]')).toContainElement(table('Cuerpo'));
    });

    it('a metric without enough data takes the new column too, and does not add the line', () => {
      const report = withStartEnd(both);
      render(<ReportCards report={{ ...report, metrics: report.metrics.map((metric) => (metric.key === 'visceralFat' ? notComparedMetric('visceralFat') : metric)) }} />);
      expect(within(row('Grasa visceral')).getByRole('cell')).toHaveAttribute('colspan', '4');
    });

    it('while two stages load, the skeleton has room for the line and the explanation', () => {
      const bars = (container: HTMLElement) => [...container.querySelectorAll('[data-text]')].map((bar) => bar.getAttribute('data-text'));
      const { container, rerender } = render(<ReportCardsLoading startEnd />);
      expect(bars(container)).toContain(explanation);
      expect(bars(container).filter((text) => text === 'Inicio → fin:')).toHaveLength(5);
      rerender(<ReportCardsLoading />);
      expect(bars(container).join()).not.toContain('Inicio');
    });
  });

  it('while it loads draws the same cards and rows, hidden from a screen reader', () => {
    const { container } = render(<ReportCardsLoading />);
    expect([...container.querySelectorAll('tbody')].map((body) => body.rows.length)).toEqual([5, 3, 3, 2]);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText('Peso')).not.toBeInTheDocument();
  });
});
