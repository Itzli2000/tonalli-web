import type { Exercise } from '@/api/exercise';
import { formatShortPastDay } from '@/dates';
import { upToOne } from '@/numbers';

interface ExerciseRecordsProps {
  records: Exercise['records'];
  today: string;
}

/** The best of the whole history. The rows are shared, so the figures stay in one line even if a name takes two. */
export function ExerciseRecords({ records: { heaviest, oneRepMax, bestSet }, today }: ExerciseRecordsProps) {
  const items = [
    { name: 'Mayor peso', record: heaviest, figure: heaviest && upToOne.format(heaviest.weightKg), unit: 'kg' },
    { name: '1RM estimado', record: oneRepMax, figure: oneRepMax && upToOne.format(oneRepMax.kg), unit: 'kg' },
    { name: 'Mejor serie', record: bestSet, figure: bestSet && `${upToOne.format(bestSet.weightKg)} × ${bestSet.reps}` },
  ];
  return (
    <dl className="grid grid-cols-[repeat(3,auto)] grid-rows-[repeat(3,auto)] gap-y-1 px-2 lg:my-2">
      {items.map(({ name, record, figure, unit }) => (
        <div
          key={name}
          className="row-span-3 grid grid-rows-subgrid border-border not-first:border-l not-first:pl-2 not-last:pr-2 min-[375px]:not-first:pl-2.5 min-[375px]:not-last:pr-2.5"
        >
          <dt className="text-[13px] text-muted-foreground">{name}</dt>
          {record ? (
            <>
              <dd className="text-xl leading-tight font-semibold tabular-nums">
                {figure}
                {unit && <span className="text-sm font-normal text-muted-foreground"> {unit}</span>}
              </dd>
              <dd className="text-xs text-muted-foreground">{formatShortPastDay(record.day, today)}</dd>
            </>
          ) : (
            <dd className="self-center text-sm text-muted-foreground">Sin datos</dd>
          )}
        </div>
      ))}
    </dl>
  );
}
