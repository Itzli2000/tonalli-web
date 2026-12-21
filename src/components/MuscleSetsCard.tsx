import type { Training } from '@/api/training';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { Progress } from '@/components/ui/progress';
import { upToOne } from '@/numbers';

type Group = NonNullable<Training['muscles']>['groups'][number]['group'];

const NAMES: Record<Group, string> = {
  legs: 'Pierna',
  back: 'Espalda',
  chest: 'Pecho',
  shoulders: 'Hombro',
  arms: 'Brazo',
  core: 'Core',
  other: 'Otro',
};

interface MuscleSetsCardProps {
  muscles: Training['muscles'];
  /** Whether the bars grow from zero. */
  animate?: boolean;
}

/** Sets per week of each muscle group. The full bar is the group with most sets. */
export function MuscleSetsCard({ muscles, animate = false }: MuscleSetsCardProps) {
  const most = Math.max(...(muscles?.groups ?? []).map(({ setsPerWeek }) => setsPerWeek));
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Series por semana</h2>
        </CardTitle>
        {muscles && (
          <CardDescription>
            Promedio de {muscles.weeks} {muscles.weeks === 1 ? 'semana' : 'semanas'}, por grupo muscular
          </CardDescription>
        )}
      </CardHeader>
      {muscles ? (
        <CardContent>
          <ul className="grid grid-cols-[auto_1fr_auto] gap-x-3 text-sm">
            {muscles.groups.map(({ group, setsPerWeek }) => (
              <li key={group} className="col-span-3 grid min-h-7.75 grid-cols-subgrid items-center">
                <span>{NAMES[group]}</span>
                <Progress
                  aria-label={NAMES[group]}
                  value={most > 0 ? (setsPerWeek / most) * 100 : 0}
                  getValueLabel={() => `${upToOne.format(setsPerWeek)} series por semana`}
                  className={animate ? '*:data-[slot=progress-indicator]:motion-safe:animate-fill' : undefined}
                />
                <span className="text-right font-semibold tabular-nums">{upToOne.format(setsPerWeek)}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs leading-normal text-muted-foreground">
            Una serie cuenta una vez por grupo: 1 si es el músculo principal, 0.5 si es secundario.
          </p>
        </CardContent>
      ) : (
        <Empty>
          <EmptyDescription>Sin series de Hevy en estas semanas</EmptyDescription>
        </Empty>
      )}
    </Card>
  );
}
