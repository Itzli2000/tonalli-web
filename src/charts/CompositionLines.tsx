import type { Body } from '@/api/body';
import { Empty, EmptyDescription } from '@/components/ui/empty';
import { isDrawn } from './is-drawn';
import { WeeklyLine } from './WeeklyLine';

type Mass = Body['composition']['fatMass'];

interface CompositionLinesProps {
  fatMass: Mass;
  muscleMass: Mass;
  /** Drawn under the muscle chart only, which is the bottom one. */
  stages: Body['stages'];
  animate: boolean;
  onStagesNote?: (note: string | null) => void;
}

/** Fat and muscle mass by week: two charts one over the other, each with its own scale of kg, on the same dates. */
export function CompositionLines({ fatMass, muscleMass, stages, animate, onStagesNote }: CompositionLinesProps) {
  return (
    <>
      <MassLine name="Masa grasa" metric={fatMass} missing="Sin pesajes" animate={animate} />
      <MassLine name="Masa muscular" metric={muscleMass} missing="Sin báscula" animate={animate} stages={stages} onStagesNote={onStagesNote} />
    </>
  );
}

interface MassLineProps {
  name: string;
  metric: Mass;
  /** The name of the weeks without data. */
  missing: string;
  animate: boolean;
  stages?: Body['stages'];
  onStagesNote?: (note: string | null) => void;
}

function MassLine({ name, metric: { series, context }, missing, ...chart }: MassLineProps) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-[13px] font-medium">{name}</h3>
      {series && isDrawn({ series }) ? (
        <WeeklyLine name={name} unit="kg" readings="pesajes" series={series} context={context} missingText={missing} short {...chart} />
      ) : (
        <Empty>
          <EmptyDescription>{series ? `${missing} en este periodo` : 'Aún no hay una semana completa en este periodo'}</EmptyDescription>
        </Empty>
      )}
    </div>
  );
}
