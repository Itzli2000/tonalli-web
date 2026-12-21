import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getTraining, type Training } from '@/api/training';
import { useFirstTime } from '@/charts/first-time';
import { MonthlyCounts } from '@/charts/MonthlyCounts';
import { MuscleSetsCard } from '@/components/MuscleSetsCard';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMonth } from '@/dates';
import { useWideScreen } from '@/hooks/use-wide-screen';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'ready'; training: Training };

/** One column, or two from lg. min-w-0 lets a long name wrap instead of widening its card. */
const cardsClass = 'grid gap-4 *:min-w-0 lg:grid-cols-2 lg:gap-5 lg:px-2';

const hasMonths = ({ months }: Training) => months.some(({ total }) => total !== null);

/** Entrenos: workouts of the last 6 months and sets per muscle group. */
export function EntrenosScreen() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getTraining()
      .then((training) => active && setState({ kind: 'ready', training }))
      .catch(() => active && setState({ kind: 'unavailable' }));
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }

  return (
    <>
      <div className="flex flex-col gap-1.5 px-2 lg:mb-2">
        <ScreenTitle>Entrenos</ScreenTitle>
        <p className="text-[13px] leading-normal text-muted-foreground">Lo que entrenaste y cuánto</p>
      </div>
      {state.kind === 'loading' && <Loading />}
      {state.kind === 'unavailable' && (
        <Empty role="alert">
          <EmptyHeader>
            <EmptyTitle>No se pudieron cargar tus entrenos</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={retry}>Reintentar</Button>
          </EmptyContent>
        </Empty>
      )}
      {state.kind === 'ready' &&
        (hasMonths(state.training) || state.training.muscles ? <Report training={state.training} /> : <NoData />)}
    </>
  );
}

function NoData() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Aún no hay datos</EmptyTitle>
        <EmptyDescription>Tus entrenos aparecen aquí cuando llega el primero, de Hevy o del reloj.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline">
          <Link to="/ajustes">Ir a Ajustes</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function Report({ training }: { training: Training }) {
  const animate = useFirstTime('entrenos');
  // In one column only the first card is on the screen on arrival; the other is already drawn.
  const wide = useWideScreen();
  const [inOneRow] = useState(wide);
  return (
    <div className={cardsClass}>
      <MonthsCard training={training} animate={animate} />
      <MuscleSetsCard muscles={training.muscles} animate={animate && inOneRow} />
    </div>
  );
}

function MonthsCard({ training, animate }: { training: Training; animate: boolean }) {
  const { months } = training;
  const { month, total } = months[months.length - 1];
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Entrenos por mes</h2>
        </CardTitle>
        {total !== null && (
          <CardDescription>
            {total} en {formatMonth(month)}
          </CardDescription>
        )}
      </CardHeader>
      {hasMonths(training) ? (
        <CardContent>
          <MonthlyCounts months={months} animate={animate} />
          <p className="text-xs leading-normal text-muted-foreground">Las tres filas usan la misma escala.</p>
        </CardContent>
      ) : (
        <Empty>
          <EmptyDescription>Sin datos en estos {months.length} meses</EmptyDescription>
        </Empty>
      )}
    </Card>
  );
}

/** The same blocks and heights as the report, so nothing jumps when it arrives. */
function Loading() {
  return (
    <div role="status">
      <span className="sr-only">Cargando tus entrenos…</span>
      <div aria-hidden="true" className={cardsClass}>
        {['Entrenos por mes', 'Series por semana'].map((name) => (
          <Card key={name}>
            <Skeleton className="h-10.75 w-52" />
            <CardContent>
              <Skeleton className="h-54" />
              <Skeleton className="h-4.5 w-3/4" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
