import { useRef, useState, type FormEvent } from 'react';
import { ApiCallError } from '@/api/http';
import { createStage, deleteStage, updateStage, type NewStage, type Stage, type StagePatch } from '@/api/stages';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { inMexicoCity } from '@/dates';
import { KIND_NAMES, stageDates } from '@/stage-names';
import { overlapMessage, type OverlapMessage } from '@/stage-overlap';

type Kind = Stage['kind'];
interface Texts {
  name: string;
  kind: Kind | '';
  startsOn: string;
  endsOn: string;
  note: string;
}
type Field = keyof Texts;
type Errors = Partial<Record<Field, string>>;
/** The overlap the API answered, with the stage it named. */
type Overlap = OverlapMessage & { otherId: string };

const EMPTY: Texts = { name: '', kind: '', startsOn: '', endsOn: '', note: '' };
const FALLBACK = 'No se pudo guardar. Intenta de nuevo.';
const GONE = 'Esta etapa ya no existe';

const textsOf = (stage: Stage): Texts => ({
  name: stage.name,
  kind: stage.kind,
  startsOn: stage.startsOn,
  endsOn: stage.endsOn ?? '',
  note: stage.note ?? '',
});

/** The errors of what was written, by field; empty when it can be sent. */
function check({ name, kind, startsOn, endsOn }: Texts): Errors {
  const errors: Errors = {};
  if (!name.trim()) errors.name = 'Escribe un nombre';
  if (!kind) errors.kind = 'Elige un tipo';
  if (!startsOn) errors.startsOn = 'Elige el día de inicio';
  else if (endsOn && endsOn < startsOn) errors.endsOn = 'El fin no puede ser antes del inicio';
  return errors;
}

/** A new stage leaves out its end and note when they are empty: the API reads that as open and without a note. */
function inputOf({ name, kind, startsOn, endsOn, note }: Texts): NewStage {
  return {
    name: name.trim(),
    kind: kind as Kind,
    startsOn,
    ...(endsOn && { endsOn }),
    ...(note.trim() && { note: note.trim() }),
  };
}

/** Only what changed; an emptied end or note is null, which clears it. */
function patchOf(stage: Stage, texts: Texts): StagePatch {
  const now = inputOf(texts);
  const patch: StagePatch = {};
  if (now.name !== stage.name) patch.name = now.name;
  if (now.kind !== stage.kind) patch.kind = now.kind;
  if (now.startsOn !== stage.startsOn) patch.startsOn = now.startsOn;
  if ((now.endsOn ?? null) !== stage.endsOn) patch.endsOn = now.endsOn ?? null;
  if ((now.note ?? null) !== stage.note) patch.note = now.note ?? null;
  return patch;
}

interface Props {
  /** The stage to edit; without it the form adds one. */
  stage?: Stage;
  onSaved: () => void;
  onClose: () => void;
  /** The stage was deleted here, or, with a notice, in another tab. */
  onRemoved: (notice?: string) => void;
}

/** The form to add or edit a stage. It goes inside a `DialogContent`. */
export function StageForm({ stage, onSaved, onClose, onRemoved }: Props) {
  const [texts, setTexts] = useState(() => (stage ? textsOf(stage) : EMPTY));
  const [errors, setErrors] = useState<Errors>({});
  const [overlap, setOverlap] = useState<Overlap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // State changes only after the next render; the ref stops a second tap that comes before it.
  const sending = useRef(false);

  function change(field: Field, text: string) {
    setTexts((current) => ({ ...current, [field]: text }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    if (field === 'startsOn' || field === 'endsOn') setOverlap(null);
    setError(null);
  }

  /** Runs one request at a time, and reads the errors that every request can have. */
  async function send(request: () => Promise<void>, fallback = FALLBACK) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      await request();
    } catch (err) {
      const code = err instanceof ApiCallError ? err.code : undefined;
      if (code === 'NOT_FOUND' && stage) onRemoved(GONE);
      else if (code === 'STAGE_OVERLAP' && err instanceof ApiCallError && err.stage)
        setOverlap({ ...overlapMessage(err.stage, texts.startsOn), otherId: err.stage.id });
      else setError(fallback);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save();
  }

  /** With `closeStageId`, the API also ends that open stage the day before this one starts. */
  function save(closeStageId?: string) {
    const found = check(texts);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (!stage) {
      void send(async () => {
        await createStage(inputOf(texts), closeStageId);
        onSaved();
      });
      return;
    }
    const patch = patchOf(stage, texts);
    if (Object.keys(patch).length === 0) return onClose();
    void send(async () => {
      await updateStage(stage.id, patch);
      onSaved();
    });
  }

  function handleDelete() {
    void send(async () => {
      await deleteStage(stage!.id);
      onRemoved();
    }, 'No se pudo borrar. Intenta de nuevo.');
  }

  const invalid = (field: Field) => Boolean(errors[field] || overlap?.field === field);
  /** What a field says under it: its error, and for the end also the hint. */
  const describedBy = (field: Field, hint?: string) =>
    [errors[field] && `stage-${field}-error`, overlap?.field === field && 'stage-overlap', hint]
      .filter(Boolean)
      .join(' ') || undefined;
  const errorText = (field: Field) =>
    errors[field] && (
      <p id={`stage-${field}-error`} className="text-sm text-limit">
        {errors[field]}
      </p>
    );

  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle className="font-display text-2xl font-normal">{stage ? 'Editar etapa' : 'Agregar etapa'}</DialogTitle>
      </DialogHeader>
      <form onSubmit={handleSubmit} noValidate className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="stage-name">Nombre</Label>
          <Input
            id="stage-name"
            autoComplete="off"
            maxLength={60}
            value={texts.name}
            onChange={(event) => change('name', event.target.value)}
            aria-invalid={invalid('name')}
            aria-describedby={describedBy('name')}
          />
          {errorText('name')}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="stage-kind">Tipo</Label>
          <Select value={texts.kind} onValueChange={(kind) => change('kind', kind)}>
            <SelectTrigger
              id="stage-kind"
              className="w-full data-[size=default]:h-11"
              aria-invalid={invalid('kind')}
              aria-describedby={describedBy('kind')}
            >
              <SelectValue placeholder="Elige uno" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(KIND_NAMES).map(([kind, name]) => (
                <SelectItem key={kind} value={kind} className="min-h-11">
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errorText('kind')}
        </div>

        <div className="flex flex-col gap-2">
          <div className="grid gap-3 min-[360px]:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="stage-startsOn">Inicio</Label>
              <Input
                id="stage-startsOn"
                type="date"
                min="2000-01-01"
                value={texts.startsOn}
                onChange={(event) => change('startsOn', event.target.value)}
                aria-invalid={invalid('startsOn')}
                aria-describedby={describedBy('startsOn')}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="stage-endsOn">Fin (opcional)</Label>
              <Input
                id="stage-endsOn"
                type="date"
                min={texts.startsOn || '2000-01-01'}
                value={texts.endsOn}
                onChange={(event) => change('endsOn', event.target.value)}
                aria-invalid={invalid('endsOn')}
                aria-describedby={describedBy('endsOn', 'stage-open-hint')}
              />
            </div>
          </div>
          {errorText('startsOn')}
          {errorText('endsOn')}
          {overlap && (
            <p id="stage-overlap" className="text-sm text-limit wrap-anywhere">
              {overlap.text}
            </p>
          )}
          {overlap?.canClose && !stage && (
            <Button
              type="button"
              variant="outline"
              className="self-start"
              disabled={busy}
              onClick={() => save(overlap.otherId)}
            >
              {overlap.closeText}
            </Button>
          )}
          <p id="stage-open-hint" className="text-[13px] text-muted-foreground">
            Sin fin, la etapa sigue abierta.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="stage-note">Nota (opcional)</Label>
          <Textarea
            id="stage-note"
            maxLength={500}
            value={texts.note}
            onChange={(event) => change('note', event.target.value)}
          />
        </div>

        {error && (
          <p role="alert" className="rounded-field bg-destructive px-3 py-2 text-sm text-destructive-foreground">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <Button type="submit" disabled={busy}>
            Guardar
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          {stage && <DeleteStage stage={stage} busy={busy} onDelete={handleDelete} />}
        </div>
      </form>
    </>
  );
}

/** "Borrar etapa", and the question before it: what goes and what stays. */
function DeleteStage({ stage, busy, onDelete }: { stage: Stage; busy: boolean; onDelete: () => void }) {
  const dates = stageDates(stage, inMexicoCity(new Date()).day);
  const goes = stage.note
    ? `Se borran su nombre, sus fechas (${dates.charAt(0).toLowerCase()}${dates.slice(1)}) y su nota.`
    : `Se borran su nombre y sus fechas (${dates.charAt(0).toLowerCase()}${dates.slice(1)}).`;
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="ghost" className="text-limit" disabled={busy}>
          Borrar etapa
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">¿Borrar la etapa {stage.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            {goes} Tus pesajes y entrenos de esos días se quedan.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDelete}>
            Sí, borrar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
