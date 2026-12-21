import { useEffect, useState } from 'react';
import { getStages, type Stage } from '@/api/stages';
import { StageForm } from '@/components/StageForm';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { inMexicoCity } from '@/dates';
import { stageDates } from '@/stage-names';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'ready'; stages: Stage[] };

/** The user's stages, newest first, and the dialog to add one. One stage at a time; days without a stage are fine. */
export function StagesSettings() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [adding, setAdding] = useState(false);

  // Each round loads the list again. A reload after saving keeps the list on screen until the answer arrives,
  // and an answer that comes after the next round started is dropped.
  const [round, setRound] = useState(0);

  useEffect(() => {
    let active = true;
    getStages()
      .then((stages) => active && setState({ kind: 'ready', stages }))
      .catch(() => active && setState({ kind: 'unavailable' }));
    return () => {
      active = false;
    };
  }, [round]);

  const reload = () => setRound((current) => current + 1);

  function retry() {
    setState({ kind: 'loading' });
    reload();
  }

  function saved() {
    setAdding(false);
    reload();
  }

  return (
    <Card aria-labelledby="stages-title" role="region">
      <CardHeader>
        <CardTitle>
          <h2 id="stages-title">Etapas</h2>
        </CardTitle>
        <CardDescription>Una a la vez. Puede haber días sin etapa.</CardDescription>
      </CardHeader>
      <CardContent>
        <Dialog open={adding} onOpenChange={setAdding}>
          {state.kind === 'loading' && (
            <div role="status" aria-label="Cargando etapas" className="flex flex-col gap-3">
              <Skeleton className="h-11" />
              <Skeleton className="h-11" />
            </div>
          )}
          {state.kind === 'unavailable' && (
            <div className="flex flex-col items-start gap-3">
              <p className="text-sm text-muted-foreground">No se pudieron cargar tus etapas</p>
              <Button variant="outline" onClick={retry}>
                Reintentar
              </Button>
            </div>
          )}
          {state.kind === 'ready' && (
            <div className="flex flex-col gap-4">
              {state.stages.length === 0 ? (
                <Empty className="p-0 md:p-0">
                  <EmptyHeader>
                    <EmptyTitle>Aún no tienes etapas</EmptyTitle>
                    <EmptyDescription>
                      Ponle nombre y fechas a un periodo, como un déficit, para verlo en Cuerpo y compararlo con otro.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <StageList stages={state.stages} />
              )}
              {/* One button for both cases: the dialog gives it the focus back, also when the first stage replaces the empty text. */}
              <DialogTrigger asChild>
                <Button variant="outline" className={state.stages.length === 0 ? 'self-center' : 'self-start'}>
                  Agregar etapa
                </Button>
              </DialogTrigger>
            </div>
          )}
          <StageForm onSaved={saved} onClose={() => setAdding(false)} />
        </Dialog>
      </CardContent>
    </Card>
  );
}

function StageList({ stages }: { stages: Stage[] }) {
  const today = inMexicoCity(new Date()).day;
  return (
    <ul>
      {stages.map((stage) => (
        <li
          key={stage.id}
          className="flex min-h-15 flex-col justify-center gap-0.5 border-t border-border py-2 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:items-center sm:gap-4"
        >
          <div className="min-w-0">
            <p className="text-[15px] wrap-anywhere">{stage.name}</p>
          </div>
          <p className="text-[13px] text-muted-foreground">{stageDates(stage, today)}</p>
        </li>
      ))}
    </ul>
  );
}
