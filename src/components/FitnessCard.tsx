import type { ReactNode } from 'react';
import type { Activity } from '@/api/activity';
import { MonthlyLine, type MonthValue } from '@/charts/MonthlyLine';
import type { ComparedMetric, ComparisonKind } from '@/change';
import { ComparisonFigures } from '@/components/ComparisonFigures';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { formatMonth } from '@/dates';
import { oneDecimal, whole } from '@/numbers';

type Months = Activity['fitnessMonthly'];

const METRICS = [
  { key: 'vo2max', name: 'VO2max', unit: '', format: oneDecimal.format },
  { key: 'restingHr', name: 'FC en reposo', unit: 'lpm', format: whole.format },
  { key: 'hrvSdnn', name: 'HRV (SDNN)', unit: 'ms', format: whole.format },
] as const;

/** The three metrics compared with the period before, and what the period is. */
export interface FitnessComparison {
  kind: ComparisonKind;
  key: Activity['period']['key'];
  asOf: string;
  vo2max: ComparedMetric;
  restingHr: ComparedMetric;
  hrvSdnn: ComparedMetric;
}

/** "de los 90 días": what the comparison covers, while the lines keep their 12 months. */
const COMPARED_PERIODS = {
  '7d': 'los 7 días', '30d': 'los 30 días', '90d': 'los 90 días', ytd: 'lo que va del año', all: 'todo tu historial',
  custom: 'las fechas que elegiste',
} as const;

/** More missing months than this are counted instead of listed. */
const MAX_LISTED = 3;
const list = new Intl.ListFormat('es-MX', { type: 'conjunction' });

const isKnown = (month: MonthValue): month is MonthValue & { value: number } => month.value !== null;

/**
 * Three small charts in one card: VO2max, resting heart rate and HRV of the last 12 months.
 * With `compared`, each one says how its period changed, in place of the month to compare with.
 */
export function FitnessCard({ months, compared, className }: { months: Months; compared?: FitnessComparison | null; className?: string }) {
  const metrics = METRICS.map(({ key, ...metric }) => ({
    ...metric,
    months: months.map((month): MonthValue => ({ month: month.month, value: month[key] })),
    figures: compared && (
      <ComparisonFigures comparison={compared[key]} kind={compared.kind} asOf={compared.asOf} format={metric.format} unit={metric.unit || undefined} />
    ),
  }));
  const withData = metrics.filter((metric) => metric.months.some(isKnown));
  const note = missingNote(withData);

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>
          <h2>Condición física por mes</h2>
        </CardTitle>
        {compared && <CardDescription>Las líneas son de 12 meses; la comparación, de {COMPARED_PERIODS[compared.key]}.</CardDescription>}
      </CardHeader>
      {withData.length > 0 ? (
        <CardContent>
          <div className="grid gap-3 xl:grid-cols-3 xl:gap-8">
            {metrics.map((metric) => (
              <Metric key={metric.name} {...metric} />
            ))}
          </div>
          {note && <p className="text-xs leading-normal text-muted-foreground">{note}</p>}
        </CardContent>
      ) : (
        <Empty>
          <EmptyDescription>Sin datos de condición física en estos {months.length} meses</EmptyDescription>
        </Empty>
      )}
    </Card>
  );
}

interface MetricProps {
  name: string;
  unit: string;
  format: (value: number) => string;
  months: MonthValue[];
  /** Before, now and change, which take the place of the month to compare with. */
  figures?: ReactNode;
}

/** One metric: the current month, the first one to compare it with, and the line between them. */
function Metric({ name, unit, format, months, figures }: MetricProps) {
  // With a space that does not break, so a figure never loses its unit at the end of a line.
  const withUnit = (value: number) => (unit ? `${format(value)}\u00a0${unit}` : format(value));
  const current = months[months.length - 1];
  const known = months.filter(isKnown);
  // The 12 months go across two years: a month of the past year says it.
  const inMonth = ({ month, value }: MonthValue & { value: number }) =>
    `${withUnit(value)} en ${formatMonth(month, month.slice(0, 4) !== current.month.slice(0, 4))}`;

  // Without the current month, the last known one is named here and never takes the place of the headline.
  const others = known.filter((month, i) => month !== months.at(-1) && (i === 0 || (!isKnown(current) && i === known.length - 1)));
  const reference = others.length > 0 ? others.map(inMonth).join(', ') : 'Sin datos para comparar';

  return (
    // In a row the three charts stay at the same height, also when one of the texts takes two lines.
    <section className="flex flex-col justify-between gap-3 border-t border-border pt-4 xl:border-0 xl:pt-0">
      <CardHeader>
        <h3 className="leading-tight">{name}</h3>
        {!figures && known.length > 0 && <CardDescription>{reference}</CardDescription>}
        <CardAction>
          {isKnown(current) ? (
            <p className="text-[17px] leading-tight font-semibold tabular-nums xl:text-[22px]">
              <span>{format(current.value)}</span>
              {unit && <span className="text-sm font-normal text-muted-foreground"> {unit}</span>}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Sin datos{known.length > 0 && ` en ${formatMonth(current.month)}`}
            </p>
          )}
        </CardAction>
      </CardHeader>
      {known.length > 0 ? (
        <MonthlyLine name={name} months={months} format={withUnit} />
      ) : (
        <p className="flex h-16 items-center text-sm text-muted-foreground">Sin datos en estos {months.length} meses</p>
      )}
      {figures}
    </section>
  );
}

/** "Sin datos de VO2max: abril". Metrics without the same months are named together. */
function missingNote(metrics: MetricProps[]): string {
  const namesByMonths = new Map<string, string[]>();
  for (const { name, months } of metrics) {
    const missing = months.filter((month) => !isKnown(month)).map(({ month }) => formatMonth(month));
    if (missing.length === 0) continue;
    const text = missing.length > MAX_LISTED ? `${missing.length} de ${months.length} meses` : list.format(missing);
    namesByMonths.set(text, [...(namesByMonths.get(text) ?? []), name]);
  }
  return [...namesByMonths].map(([text, names]) => `Sin datos de ${list.format(names)}: ${text}`).join('. ');
}
