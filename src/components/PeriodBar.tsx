import { useId } from 'react';
import { Link, useLocation } from 'react-router';
import { cn } from 'cn';
import { DatesDialog } from '@/components/DatesDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { ComparedDates } from '@/change';
import { daysBetween, formatShortPastRange } from '@/dates';
import { MAX_DAYS_BY_DAY, reportLink, type Period, type PeriodOption, type ReportOrigin } from '@/period';
import { WAITING_CLASS } from './waiting-class';

interface Option {
  value: Exclude<PeriodOption, 'fechas'>;
  text: string;
  /** What a screen reader says, when "d" would not be clear. */
  name?: string;
  /** The text of the switch. */
  compares: string;
}

const FIRST_AND_LAST = 'Comparar la primera semana con la última';
const OPTIONS: Option[] = [
  { value: '7d', text: '7 d', name: '7 días', compares: 'Comparar con los 7 días anteriores' },
  { value: '30d', text: '30 d', name: '30 días', compares: 'Comparar con los 30 días anteriores' },
  { value: '90d', text: '90 d', name: '90 días', compares: 'Comparar con los 90 días anteriores' },
  { value: 'anio', text: 'Año', compares: FIRST_AND_LAST },
  { value: 'todo', text: 'Todo', compares: FIRST_AND_LAST },
];

const isOption = (value: string): value is Option['value'] => OPTIONS.some((option) => option.value === value);

/** With your dates, as many days before, or as many weeks when they are too many to go by days. */
function comparesDates({ from, to }: Period): string {
  const days = from && to ? daysBetween(from, to) + 1 : Infinity;
  if (days > MAX_DAYS_BY_DAY) return 'Comparar con las semanas anteriores';
  return days === 1 ? 'Comparar con el día anterior' : `Comparar con los ${days} días anteriores`;
}

interface PeriodBarProps {
  period: Period;
  onChange: (next: Period) => void;
  /** Without it there is no "Comparar": Ejercicio and Informe. */
  comparable?: boolean;
  /** The screen that opens the report from here. Without it there is no "Ver informe": Ejercicio and Informe. */
  report?: ReportOrigin;
  /** What the figures on the screen compare, if they do: while a new choice loads, still the old dates. `asOf` is the last day that counts. */
  dates?: ComparedDates | null;
  /** Whether those figures wait for the ones of the period chosen: their dates dim with them. */
  waiting?: boolean;
  /** The days of the period, once its answer is here, so "Elegir fechas" starts with them in Todo. */
  days?: { from: string; to: string } | null;
}

/**
 * The period of a screen, "Comparar" and "Ver informe". The switch goes under the options on a phone and
 * next to them from lg; "Ver informe" always has the next line.
 */
export function PeriodBar({ period, onChange, comparable = true, report, dates, waiting = false, days }: PeriodBarProps) {
  const switchId = useId();
  const compares = OPTIONS.find(({ value }) => value === period.option)?.compares ?? comparesDates(period);
  const choose = (
    <div className="flex flex-col items-start gap-x-6 lg:flex-row lg:items-center">
      <div className="flex w-full gap-2 min-[375px]:w-fit">
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label="Periodo"
          // With your dates none of the five is chosen: the calendar is.
          value={period.option}
          // Tapping the chosen option again would leave none, and one is always chosen. The dates stay out.
          onValueChange={(value) => isOption(value) && onChange({ option: value, compare: period.compare })}
          className="min-w-0 flex-1 min-[375px]:flex-none"
        >
          {OPTIONS.map(({ value, text, name }) => (
            <ToggleGroupItem key={value} value={value} aria-label={name} className="h-11 flex-auto px-1.5 text-[15px] font-normal min-[375px]:flex-none min-[375px]:px-3">
              {text}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <DatesDialog period={period} days={days} onChoose={onChange} />
      </div>
      {comparable && (
        <div className="flex min-h-11 items-center gap-3">
          <Switch id={switchId} checked={period.compare} onCheckedChange={(compare) => onChange({ ...period, compare })} />
          <Label htmlFor={switchId} className="min-h-11 leading-snug font-normal">
            {compares}
          </Label>
        </div>
      )}
    </div>
  );
  return (
    <div className="flex flex-col px-2 lg:gap-3">
      {choose}
      {report && <ReportLine from={report} dates={dates} waiting={waiting} />}
    </div>
  );
}

/**
 * "Ver informe", always in its own line, so turning "Comparar" on does not move the cards.
 * On a phone it goes at the right edge; from lg after the dates, or at the left edge without them.
 */
function ReportLine({ from, dates, waiting }: { from: ReportOrigin; dates?: ComparedDates | null; waiting: boolean }) {
  const { search } = useLocation();
  return (
    <div className="flex min-h-11 w-full items-center gap-4">
      {dates && (
        // On a phone each side has its line, and "contra" starts the second one; from lg they are one line.
        <p className={cn('text-[13px] leading-normal text-muted-foreground', waiting && WAITING_CLASS)}>
          <span className="block lg:inline">{formatShortPastRange(dates.before, dates.asOf)}</span>{' '}
          <span className="block lg:inline">contra {formatShortPastRange(dates.now, dates.asOf)}</span>
        </p>
      )}
      <Button asChild variant="outline" className="ml-auto h-11 shrink-0 lg:ml-0">
        <Link to={reportLink(search, from)}>Ver informe</Link>
      </Button>
    </div>
  );
}
