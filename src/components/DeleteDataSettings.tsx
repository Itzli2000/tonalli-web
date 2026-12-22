import { useRef, useState } from 'react';
import { deleteHealthData } from '@/api/data';
import { ApiCallError } from '@/api/http';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

const CONFIRMATION = 'BORRAR TODO';
// The API gives this code for a Hevy sync and also for a second deletion, so no cause is stated as fact.
const BUSY =
  'No se borró nada: hay otra operación en curso, por ejemplo una sincronización de Hevy. Espera unos minutos e inténtalo de nuevo.';
// Without an answer the web cannot know whether the data is still there.
const UNCONFIRMED = 'No se pudo confirmar el borrado. Inténtalo de nuevo.';
// Not `disabled`, which would take the focus away: the buttons only look and read as disabled.
const INERT = 'aria-disabled:pointer-events-none aria-disabled:opacity-50';

/** Deletes all the health data, behind a dialog that asks to write the confirmation. */
export function DeleteDataSettings({ onDeleted, onUnconfirmed }: { onDeleted?: () => void; onUnconfirmed?: () => void }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Phone keyboards add a space after the last word.
  const confirmed = typed.trim() === CONFIRMATION;
  // The state is not enough: a second tap can arrive before React draws it.
  const busy = useRef(false);

  function change(next: boolean) {
    // Neither "Cancelar" nor Escape close it while the request runs.
    if (busy.current) return;
    setOpen(next);
    setTyped('');
    setError(null);
    if (next) setDeleted(false);
  }

  async function remove() {
    if (busy.current || !confirmed) return;
    busy.current = true;
    setDeleting(true);
    setError(null);
    try {
      await deleteHealthData();
      setOpen(false);
      setDeleted(true);
      onDeleted?.();
    } catch (err) {
      setError(err instanceof ApiCallError && err.code === 'SYNC_IN_PROGRESS' ? BUSY : UNCONFIRMED);
      // No answer of the API, such as a network failure: it may have deleted the data.
      if (!(err instanceof ApiCallError && err.code)) onUnconfirmed?.();
    } finally {
      busy.current = false;
      setDeleting(false);
    }
  }

  return (
    <Card aria-labelledby="delete-title" role="region">
      <CardHeader>
        <CardTitle>
          <h2 id="delete-title">Borrar datos de salud</h2>
        </CardTitle>
        <CardDescription className="leading-normal">
          Borra todo lo que Tonalli guardó de Salud, Hevy y tu báscula. Tu cuenta, tus metas y tus etapas se quedan.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AlertDialog open={open} onOpenChange={change}>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" className="self-start">
              Borrar datos de salud
            </Button>
          </AlertDialogTrigger>
          {/* It scrolls: on a small phone, or with the keyboard open, it is taller than the screen. */}
          <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <AlertDialogHeader>
              <AlertDialogTitle>¿Borrar tus datos de salud?</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="flex w-full flex-col gap-3 text-left leading-normal">
                  <p>
                    <span className="font-medium text-foreground">Se borra:</span> lo que llegó de Salud, Hevy y tu
                    báscula, y los resúmenes por día.
                  </p>
                  <p>
                    <span className="font-medium text-foreground">Se queda:</span> tu cuenta, tus metas, tus etapas y la
                    conexión con Hevy.
                  </p>
                  <div className="flex flex-col gap-2 rounded-field bg-warning-surface px-3 py-2 text-foreground">
                    <p>
                      El historial que importaste una sola vez (Salud y tus primeros pesajes) no vuelve solo: hay que
                      correr esas importaciones otra vez, a mano. Lo nuevo sí sigue llegando.
                    </p>
                    <p>
                      Si Hevy sigue conectado, tu historial de entrenos vuelve en la siguiente sincronización. Para que
                      no vuelva, desconéctalo antes.
                    </p>
                  </div>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-col gap-2">
              <Label htmlFor="confirm-delete" className="leading-normal">
                Escribe {CONFIRMATION} para confirmar
              </Label>
              <Input
                id="confirm-delete"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                readOnly={deleting}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="rounded-field bg-destructive px-3 py-2 text-sm leading-normal text-destructive-foreground">
                {error}
              </p>
            )}
            {/* Always there, so that a screen reader hears what appears in it. */}
            <p role="status" className="sr-only">
              {deleting && 'Borrando…'}
            </p>
            <AlertDialogFooter>
              <AlertDialogCancel className={INERT} aria-disabled={deleting}>
                Cancelar
              </AlertDialogCancel>
              <Button
                variant="destructive"
                className={INERT}
                disabled={!confirmed}
                aria-disabled={deleting}
                onClick={remove}
              >
                {/* The button says it in words. */}
                {deleting && <Spinner aria-hidden="true" />}
                {deleting ? 'Borrando…' : 'Borrar todo'}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        {/* Always there, so that a screen reader hears what appears in it. */}
        <p
          role="status"
          className={deleted ? 'rounded-field bg-secondary px-3 py-2 text-sm leading-normal text-secondary-foreground' : 'sr-only'}
        >
          {deleted && 'Tus datos de salud se borraron.'}
        </p>
      </CardContent>
    </Card>
  );
}
