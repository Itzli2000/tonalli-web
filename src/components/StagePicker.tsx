import { useId } from 'react';
import { cn } from 'cn';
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
  /** For the weeks of each side; null while it loads. That of another choice is not used. */
  report: Report | null;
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

/** Against its first week, both sides of the report have the stage of "Ahora". */
const isReportOf = ({ before, now }: Report, choice: StageChoice) =>
  now.stage?.id === choice.now && before.stage?.id === (choice.before === FIRST_WEEK ? choice.now : choice.before);

/**
 * "Antes" and "Ahora", each with its dates and weeks: side by side, or one above the other under
 * 375 px, so a long name fits. The dates of a stage change with the choice; the weeks come with
 * its report, and until then their line is empty. The first option of "Antes" is the first week of the stage of "Ahora".
 */
export function StagePicker({ stages, choice, onChange, report, today }: StagePickerProps) {
  const id = useId();
  const stageOf = (stageId: string) => stages.find((stage) => stage.id === stageId)!;
  const sides = report && isReportOf(report, choice) ? report : null;
  /** Always two lines: what is not known yet is an empty one, at the end. */
  const linesOf = (dates: string | null, side: 'before' | 'now') => {
    const known = [dates, sides && weeksText(sides[side].weeks)].filter((line) => line !== null);
    return [known[0] ?? '', known[1] ?? ''];
  };

  const firstWeekRange = sides?.before.range;
  const beforeDates =
    choice.before === FIRST_WEEK ? (firstWeekRange ? formatShortPastRange(firstWeekRange, today) : null) : stageDates(stageOf(choice.before), today);
  const lists = [
    {
      name: 'Antes',
      value: choice.before,
      lines: linesOf(beforeDates, 'before'),
      options: [{ id: FIRST_WEEK, name: FIRST_WEEK_NAME, disabled: false }, ...stages.map(({ id, name }) => ({ id, name, disabled: id === choice.now }))],
      change: (before: string) => onChange({ ...choice, before }),
    },
    {
      name: 'Ahora',
      value: choice.now,
      lines: linesOf(stageDates(stageOf(choice.now), today), 'now'),
      options: stages.map(({ id, name }) => ({ id, name, disabled: false })),
      // "Antes" can't be the same stage: it goes back to its first week.
      change: (now: string) => onChange({ now, before: now === choice.before ? FIRST_WEEK : choice.before }),
    },
  ];

  return (
    // Both fields are as high as the higher one: equal rows one above the other, shared rows side by side.
    <div className="grid auto-rows-fr gap-4 px-2 min-[375px]:auto-rows-auto min-[375px]:grid-cols-2 min-[375px]:gap-y-2">
      {lists.map(({ name, value, lines, options, change }) => (
        <div key={name} className="grid min-w-0 grid-rows-[auto_1fr_auto] gap-2 min-[375px]:row-span-3 min-[375px]:grid-rows-subgrid">
          <Label htmlFor={`${id}${name}`}>{name}</Label>
          <Select value={value} onValueChange={change}>
            {/* Less padding and gap on a phone: at 375 px the name of the first week just fits in two lines. */}
            <SelectTrigger
              id={`${id}${name}`}
              className={cn(
                'w-full min-w-0 max-lg:gap-1 max-lg:pr-1 max-lg:pl-2 text-left leading-snug wrap-anywhere whitespace-normal data-[size=default]:h-auto data-[size=default]:min-h-11',
                // With a larger font the name of the first week needs up to four lines, at 375 px. That of a stage can be long, so it stays in two.
                value === FIRST_WEEK ? '*:data-[slot=select-value]:line-clamp-4' : '*:data-[slot=select-value]:line-clamp-2',
              )}
            >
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
          <div className="text-[13px] leading-normal text-muted-foreground">
            {lines.map((line, index) => <p key={index} className="min-h-[1.5em]">{line}</p>)}
          </div>
        </div>
      ))}
    </div>
  );
}
