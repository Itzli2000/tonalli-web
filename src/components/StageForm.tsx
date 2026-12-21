import { useRef, useState, type FormEvent } from 'react';
import { createStage, type NewStage, type Stage } from '@/api/stages';
import { Button } from '@/components/ui/button';
import { DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { KIND_NAMES } from '@/stage-names';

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

const EMPTY: Texts = { name: '', kind: '', startsOn: '', endsOn: '', note: '' };
const FALLBACK = 'No se pudo guardar. Intenta de nuevo.';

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

/** The content of the dialog that adds a stage. It goes inside a `Dialog`, which opens and closes it. */
export function StageForm({ onSaved, onClose }: { onSaved: (stage: Stage) => void; onClose: () => void }) {
  const [texts, setTexts] = useState(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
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
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const found = check(texts);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      onSaved(await createStage(inputOf(texts)));
    } catch {
      setError(FALLBACK);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  /** What a field says under it: its error, and for the end also the hint. */
  const describedBy = (field: Field, hint?: string) =>
    [errors[field] && `stage-${field}-error`, hint].filter(Boolean).join(' ') || undefined;
  const errorText = (field: Field) =>
    errors[field] && (
      <p id={`stage-${field}-error`} className="text-sm text-limit">
        {errors[field]}
      </p>
    );

  return (
    <DialogContent aria-describedby={undefined} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
      <DialogHeader className="text-left">
        <DialogTitle className="font-display text-2xl font-normal">Agregar etapa</DialogTitle>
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
            aria-invalid={Boolean(errors.name)}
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
              aria-invalid={Boolean(errors.kind)}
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
                aria-invalid={Boolean(errors.startsOn)}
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
                aria-invalid={Boolean(errors.endsOn)}
                aria-describedby={describedBy('endsOn', 'stage-open-hint')}
              />
            </div>
          </div>
          {errorText('startsOn')}
          {errorText('endsOn')}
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
        </div>
      </form>
    </DialogContent>
  );
}
