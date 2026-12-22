import { comparedWeeks, formatChange, NOTHING_TO_COMPARE, type ComparisonBase, type ComparisonKind } from '@/change';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface ComparisonTableProps extends ComparisonBase {
  /** The name of the table, for a screen reader. */
  caption: string;
  kind: ComparisonKind;
  /** The last complete day, as the API sends it. A week of another year says its year. */
  asOf: string;
  /** `note` goes under the name: the weeks of a row that are not those of the head. */
  rows: { name: string; before: number; now: number; change: number; note?: string }[];
  format: (value: number) => string;
}

const headClass = 'px-0 py-2.5 align-top font-normal text-muted-foreground';
const figureClass = 'py-2 pr-0 pl-3 text-right max-[374px]:pl-2';

/** Before, now and change of what is counted per week, one row for each kind or muscle group. */
export function ComparisonTable({ caption, kind, asOf, rows, format, ...comparison }: ComparisonTableProps) {
  if (comparison.status !== 'ok') {
    return <p className="border-t border-border pt-3 text-sm text-muted-foreground">{NOTHING_TO_COMPARE}</p>;
  }
  const weeks = comparedWeeks(kind, comparison, asOf);
  const columns = [{ name: 'Antes', week: weeks.before }, { name: 'Ahora', week: weeks.now }, { name: 'Cambio' }];
  return (
    <div className="border-t border-border">
      <Table className="tabular-nums">
        <TableCaption className="sr-only">{caption}</TableCaption>
        <TableHeader>
          <TableRow className="border-border hover:bg-transparent">
            <TableHead scope="col" className={headClass}>
              Por semana
            </TableHead>
            {columns.map(({ name, week }) => (
              <TableHead key={name} scope="col" className={`${headClass} pl-3 text-right whitespace-normal max-[374px]:pl-2`}>
                {name}
                {week && <span className="block text-xs text-balance"> {week}</span>}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ name, before, now, change, note }) => (
            <TableRow key={name} className="border-border hover:bg-transparent">
              <TableHead scope="row" className="h-auto px-0 py-2 font-normal whitespace-normal">
                {name}
                {note && <span className="block text-xs text-balance text-muted-foreground">{note}</span>}
              </TableHead>
              <TableCell className={figureClass}>{format(before)}</TableCell>
              <TableCell className={figureClass}>{format(now)}</TableCell>
              <TableCell className={`${figureClass} font-semibold`}>{formatChange(change, format)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
