import { cn } from 'cn';
import { comparedWeeks, formatChange, NOTHING_TO_COMPARE, withUnit, type ComparedMetric, type ComparisonKind } from '@/change';

interface ComparisonFiguresProps {
  comparison: ComparedMetric;
  kind: ComparisonKind;
  /** The last day that counts, as the API sends it. A week of another year says its year. */
  asOf: string;
  format: (value: number) => string;
  unit?: string;
  /** Only when it is not the one of the figures: body fat is in %, and its change in points. */
  changeUnit?: string;
}

/** Before, now and change of one metric, under its chart. The rows are shared, so the figures stay in one line. */
export function ComparisonFigures({ comparison, kind, asOf, format, unit, changeUnit = unit }: ComparisonFiguresProps) {
  const { before, now, change } = comparison;
  if (comparison.status !== 'ok' || before === null || now === null || change === null) {
    return <p className="border-t border-border pt-3 text-sm text-muted-foreground">{NOTHING_TO_COMPARE}</p>;
  }
  const weeks = comparedWeeks(kind, comparison, asOf);
  const items = [
    { name: 'Antes', week: weeks.before, figure: withUnit(format(before), unit) },
    { name: 'Ahora', week: weeks.now, figure: withUnit(format(now), unit) },
    { name: 'Cambio', figure: formatChange(change, format, changeUnit), isChange: true },
  ];
  return (
    // Three equal columns, but one with a wide figure takes room from the others: at 320 px sleep needs it.
    <dl className="grid grid-cols-[repeat(3,1fr)] grid-rows-[repeat(2,auto)] gap-x-2 gap-y-1 border-t border-border pt-3 min-[375px]:gap-x-3">
      {items.map(({ name, week, figure, isChange }) => (
        <div key={name} className={cn('row-span-2 grid grid-rows-subgrid', isChange && 'text-right')}>
          <dt className="text-[13px] text-muted-foreground">
            {name}
            {week && <span className="block text-xs text-balance"> {week}</span>}
          </dt>
          <dd className={cn('text-[15px] whitespace-nowrap tabular-nums', isChange && 'font-semibold')}>{figure}</dd>
        </div>
      ))}
    </dl>
  );
}
