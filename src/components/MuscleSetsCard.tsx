import type { Training } from '@/api/training';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { Progress } from '@/components/ui/progress';
import { ComparisonTable } from '@/components/ComparisonTable';
import { upToOne } from '@/numbers';

type Group = NonNullable<Training['muscles']>['groups'][number]['group'];

export const GROUP_NAMES: Record<Group | 'all', string> = {
  all: 'Todas',
  legs: 'Pierna',
  back: 'Espalda',
  chest: 'Pecho',
  shoulders: 'Hombro',
  arms: 'Brazo',
  core: 'Core',
  other: 'Otro',
};

const RULE = 'Una serie cuenta una vez por grupo: 1 si es el músculo principal, 0.5 si es secundario.';

/** Why the groups add up to more than "Todas", and, comparing two single weeks, why the bars are not the table. */
function noteOf(weeks: number, kind: 'average' | 'first_last' | undefined, withBars: boolean) {
  if (!kind) return RULE;
  const bars = withBars && kind === 'first_last' ? `Las barras son el promedio de las ${weeks} semanas; la tabla compara dos semanas sueltas. ` : '';
  return `${bars}${RULE} Por eso los grupos suman más que Todas.`;
}

/** What the bars are of. The figures are per week, so those of 7 days are their total. */
function spanText({ weeks, days }: NonNullable<Training['muscles']>) {
  if (days === undefined) return `Promedio de ${weeks} ${weeks === 1 ? 'semana' : 'semanas'}`;
  return `${days === 7 ? 'Total' : 'Promedio'} de ${days} ${days === 1 ? 'día' : 'días'}`;
}

interface MuscleSetsCardProps {
  /** Whether the period goes by days, and not by complete weeks. */
  byDays?: boolean;
  muscles: Training['muscles'];
  /** The sets of the period against those before it, with "Todas" first. */
  comparison?: { kind: 'average' | 'first_last'; asOf: string; sets: NonNullable<Training['setsComparison']> };
  /** Whether the bars grow from zero. */
  animate?: boolean;
}

/** Sets per week of each muscle group. The full bar is the group with most sets. */
export function MuscleSetsCard({ byDays = false, muscles, comparison, animate = false }: MuscleSetsCardProps) {
  const most = Math.max(...(muscles?.groups ?? []).map(({ setsPerWeek }) => setsPerWeek));
  // Weeks with no set in any group draw no bars, but the comparison still counts them as 0 (P11).
  const withBars = muscles !== null && most > 0;
  const empty = (
    <Empty>
      <EmptyDescription>Sin series de Hevy en {byDays ? 'estos días' : 'estas semanas'}</EmptyDescription>
    </Empty>
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Series por semana</h2>
        </CardTitle>
        {withBars && (
          <CardDescription>{spanText(muscles)}, por grupo muscular</CardDescription>
        )}
      </CardHeader>
      {muscles && (withBars || comparison) ? (
        <CardContent>
          {withBars ? (
            <ul className="grid grid-cols-[auto_1fr_auto] gap-x-3 text-sm">
              {muscles.groups.map(({ group, setsPerWeek }) => (
                <li key={group} className="col-span-3 grid min-h-7.75 grid-cols-subgrid items-center">
                  <span>{GROUP_NAMES[group]}</span>
                  <Progress
                    aria-label={GROUP_NAMES[group]}
                    value={(setsPerWeek / most) * 100}
                    getValueLabel={() => `${upToOne.format(setsPerWeek)} series por semana`}
                    className={animate ? '*:data-[slot=progress-indicator]:motion-safe:animate-fill' : undefined}
                  />
                  <span className="text-right font-semibold tabular-nums">{upToOne.format(setsPerWeek)}</span>
                </li>
              ))}
            </ul>
          ) : (
            empty
          )}
          {comparison && (
            <ComparisonTable
              caption="Series por semana, antes y ahora"
              kind={comparison.kind}
              asOf={comparison.asOf}
              {...comparison.sets}
              rows={comparison.sets.rows.map(({ key, ...row }) => ({ name: GROUP_NAMES[key as Group | 'all'] ?? key, ...row }))}
              format={(value) => upToOne.format(value)}
            />
          )}
          <p className="text-xs leading-normal text-muted-foreground">{noteOf(muscles.weeks, comparison?.kind, withBars)}</p>
        </CardContent>
      ) : (
        empty
      )}
    </Card>
  );
}
