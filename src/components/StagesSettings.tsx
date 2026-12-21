import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { getStages, type Stage } from '@/api/stages';
import { StageForm } from '@/components/StageForm';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { inMexicoCity } from '@/dates';
import { stageDates } from '@/stage-names';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'ready'; stages: Stage[] };

/** The user's stages, newest first, and the dialog to add or edit one. One stage at a time; days without a stage are fine. */
export function StagesSettings() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [form, setForm] = useState<{ open: boolean; stage?: Stage }>({ open: false });
  const [notice, setNotice] = useState<string | null>(null);
  // The button that opened the dialog gets the focus back; without it, "Agregar etapa" does.
  const opener = useRef<HTMLElement | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  // Each round loads the list again. A reload after a change keeps the list on screen until the answer arrives,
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

  function open(event: MouseEvent<HTMLElement>, stage?: Stage) {
    opener.current = event.currentTarget;
    setNotice(null);
    setForm({ open: true, stage });
  }

  const close = () => setForm((current) => ({ ...current, open: false }));

  function saved() {
    close();
    reload();
  }

  /** Its "Editar" goes away with it, so the focus goes to "Agregar etapa". */
  function removed(text?: string) {
    opener.current = null;
    setNotice(text ?? null);
    close();
    reload();
  }

  function focusBack(event: Event) {
    event.preventDefault();
    (opener.current?.isConnected ? opener.current : addButton.current)?.focus();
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
            {notice && (
              <p role="status" className="rounded-field bg-muted px-3 py-2 text-sm">
                {notice}
              </p>
            )}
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
              <StageList stages={state.stages} onEdit={open} />
            )}
            {/* One button for both cases, so it keeps the focus when the first stage replaces the empty text. */}
            <Button
              ref={addButton}
              variant="outline"
              className={state.stages.length === 0 ? 'self-center' : 'self-start'}
              onClick={(event) => open(event)}
            >
              Agregar etapa
            </Button>
          </div>
        )}
        <Dialog open={form.open} onOpenChange={(isOpen) => !isOpen && close()}>
          <DialogContent
            aria-describedby={undefined}
            className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
            onCloseAutoFocus={focusBack}
          >
            <StageForm stage={form.stage} onSaved={saved} onClose={close} onRemoved={removed} />
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

function StageList({ stages, onEdit }: { stages: Stage[]; onEdit: (event: MouseEvent<HTMLElement>, stage: Stage) => void }) {
  const today = inMexicoCity(new Date()).day;
  return (
    <ul>
      {stages.map((stage) => (
        <li key={stage.id} className="flex min-h-15 items-center gap-3 border-t border-border py-2">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:items-center sm:gap-4">
            <div className="min-w-0">
              <p className="text-[15px] wrap-anywhere">{stage.name}</p>
            </div>
            <p className="text-[13px] text-muted-foreground">{stageDates(stage, today)}</p>
          </div>
          <Button variant="link" className="-mr-4 shrink-0" aria-label={`Editar ${stage.name}`} onClick={(event) => onEdit(event, stage)}>
            Editar
          </Button>
        </li>
      ))}
    </ul>
  );
}
