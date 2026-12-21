import { useId } from 'react';
import type { Report } from '@/api/report';
import type { Stage } from '@/api/stages';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatShortDay, formatShortPastRange } from '@/dates';
import { FIRST_WEEK, type StageChoice } from '@/period';

const FIRST_WEEK_NAME = 'Primera semana de la misma etapa';

interface StagePickerProps {
  /** Newest first, as the API sends them. */
  stages: Stage[];
  choice: StageChoice;
  onChange: (next: StageChoice) => void;
  /** The two sides of the report, for their weeks; null while it loads. */
  sides: Pick<Report, 'before' | 'now'> | null;
  today: string;
}

const weeksText = (weeks: number) => `${weeks} ${weeks === 1 ? 'semana' : 'semanas'}`;

/** "5 ene", or "5 ene 2099" in another year. */
const shortDay = (day: string, today: string) => (day.slice(0, 4) === today.slice(0, 4) ? formatShortDay(day) : `${formatShortDay(day)} ${day.slice(0, 4)}`);

/** "13 may al 27 oct", "4 nov a hoy", or "Empieza el 5 ene" for one that has not started. */
function stageDates({ startsOn, endsOn }: Pick<Stage, 'startsOn' | 'endsOn'>, today: string): string {
  if (startsOn > today) return `Empieza el ${shortDay(startsOn, today)}`;
  if (endsOn === null) return `${shortDay(startsOn, today)} a hoy`;
  return formatShortPastRange({ from: startsOn, to: endsOn }, today);
}

/**
 * "Antes" and "Ahora", each with its dates and weeks: side by side, or one above the other under
 * 375 px, so a long name fits. The first option of "Antes" is the first week of the stage of "Ahora".
 */
export function StagePicker({ stages, choice, onChange, sides, today }: StagePickerProps) {
  const id = useId();
  const stageOf = (stageId: string) => stages.find((stage) => stage.id === stageId)!;
  const withWeeks = (dates: string | null, side: 'before' | 'now') =>
    [dates, sides && weeksText(sides[side].weeks)].filter(Boolean).join(', ');

  const firstWeekRange = sides?.before.range;
  const beforeDates =
    choice.before === FIRST_WEEK ? (firstWeekRange ? formatShortPastRange(firstWeekRange, today) : null) : stageDates(stageOf(choice.before), today);
  const lists = [
    {
      name: 'Antes',
      value: choice.before,
      dates: withWeeks(beforeDates, 'before'),
      options: [{ id: FIRST_WEEK, name: FIRST_WEEK_NAME, disabled: false }, ...stages.map(({ id, name }) => ({ id, name, disabled: id === choice.now }))],
      change: (before: string) => onChange({ ...choice, before }),
    },
    {
      name: 'Ahora',
      value: choice.now,
      dates: withWeeks(stageDates(stageOf(choice.now), today), 'now'),
      options: stages.map(({ id, name }) => ({ id, name, disabled: false })),
      // "Antes" can't be the same stage: it goes back to its first week.
      change: (now: string) => onChange({ now, before: now === choice.before ? FIRST_WEEK : choice.before }),
    },
  ];

  return (
    <div className="grid gap-4 px-2 min-[375px]:grid-cols-2">
      {lists.map(({ name, value, dates, options, change }) => (
        <div key={name} className="flex min-w-0 flex-col gap-2">
          <Label htmlFor={`${id}${name}`}>{name}</Label>
          <Select value={value} onValueChange={change}>
            <SelectTrigger id={`${id}${name}`} className="w-full min-w-0 data-[size=default]:h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.id} value={option.id} disabled={option.disabled} className="min-h-11">
                  {option.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {dates && <p className="text-[13px] leading-normal text-muted-foreground">{dates}</p>}
        </div>
      ))}
    </div>
  );
}
