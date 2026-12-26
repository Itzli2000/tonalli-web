import type { Body } from '@/api/body';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { isDrawn } from './is-drawn';
import { WeeklyLine } from './WeeklyLine';

type Mass = Body['composition']['fatMass'];

interface CompositionLinesProps {
  fatMass: Mass;
  muscleMass: Mass;
  byDays?: boolean;
  /** Drawn under the muscle chart only, which is the bottom one. */
  stages: Body['stages'];
  animate: boolean;
  onStagesNote?: (note: string | null) => void;
}

/** Fat and muscle mass by week, or by day: two charts one over the other, each with its own scale of kg, on the same dates. */
export function CompositionLines({ fatMass, muscleMass, byDays, stages, animate, onStagesNote }: CompositionLinesProps) {
  return (
    <>
      <MassLine name="Masa grasa" metric={fatMass} missing="Sin pesajes" byDays={byDays} animate={animate} />
      <MassLine name="Masa muscular" metric={muscleMass} missing="Sin báscula" byDays={byDays} animate={animate} stages={stages} onStagesNote={onStagesNote} />
    </>
  );
}

interface MassLineProps {
  name: string;
  metric: Mass;
  /** The name of the points without data. */
  missing: string;
  byDays?: boolean;
  animate: boolean;
  stages?: Body['stages'];
  onStagesNote?: (note: string | null) => void;
}

function MassLine({ name, metric: { series }, missing, ...chart }: MassLineProps) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-[13px] font-medium">{name}</h3>
      {series && isDrawn({ series }) ? (
        <WeeklyLine name={name} unit="kg" readings="pesajes" series={series} missingText={missing} short {...chart} />
      ) : (
        <Empty>
          <EmptyDescription>{series ? `${missing} en este periodo` : 'Aún no hay una semana completa en este periodo'}</EmptyDescription>
        </Empty>
      )}
    </div>
  );
}
