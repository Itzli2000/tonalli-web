import { useEffect, useState, type FormEvent } from 'react';
import { ApiCallError } from '@/api/http';
import { getUserSettings, updateUserSettings, type UserSettings } from '@/api/user-settings';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'ready'; settings: UserSettings };
type Goal = 'sleepGoalMin' | 'stepsGoal' | 'weightLimitKg' | 'alertWeeks';
type Texts = Record<Goal, string>;

const number = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });

/** "80.5" or "80,5": phones offer one or the other as the decimal key. */
const decimal = (text: string) => Number(text.replace(',', '.'));
/** "10,000" or "10 000": in steps the comma only separates thousands. */
const thousands = (text: string) => Number(text.replace(/[,\s]/g, ''));

interface GoalField {
  goal: Goal;
  label: string;
  unit: string;
  inputMode: 'decimal' | 'numeric';
  placeholder?: string;
  hint?: string;
  /** Whether a number is one the API would refuse, to say so before sending it. */
  refuses?: (value: number) => boolean;
  toText: (settings: UserSettings) => string;
  /** The value for the API; NaN when the text is not a number. */
  parse: (text: string) => number | null;
}

const FIELDS: GoalField[] = [
  {
    goal: 'sleepGoalMin',
    label: 'Sueño',
    unit: 'horas',
    inputMode: 'decimal',
    toText: (s) => number.format(s.sleepGoalMin / 60),
    parse: (text) => (text ? Math.round(decimal(text) * 60) : NaN),
  },
  {
    goal: 'stepsGoal',
    label: 'Pasos',
    unit: 'al día',
    inputMode: 'numeric',
    toText: (s) => number.format(s.stepsGoal),
    parse: (text) => (text ? thousands(text) : NaN),
  },
  {
    goal: 'weightLimitKg',
    label: 'Límite de peso',
    unit: 'kg',
    inputMode: 'decimal',
    placeholder: 'Sin límite',
    toText: (s) => (s.weightLimitKg === null ? '' : number.format(s.weightLimitKg)),
    parse: (text) => (text ? decimal(text) : null),
  },
  {
    goal: 'alertWeeks',
    label: 'Semanas para la alerta',
    unit: 'semanas',
    inputMode: 'numeric',
    hint: 'De 2 a 8. Inicio te avisa cuando tu promedio semanal pasa tu límite esas semanas seguidas.',
    refuses: (value) => !Number.isInteger(value) || value < 2 || value > 8,
    toText: (s) => String(s.alertWeeks),
    parse: (text) => (text ? decimal(text) : NaN),
  },
];

const textsOf = (settings: UserSettings) =>
  Object.fromEntries(FIELDS.map(({ goal, toText }) => [goal, toText(settings)])) as Texts;

const OUT_OF_RANGE = 'Hay un valor fuera de rango. Revísalo e intenta de nuevo.';
const FALLBACK = 'No se pudo guardar. Intenta de nuevo.';

/** The goals the reports compare with, and the weight limit, which can be left empty. */
export function GoalsSettings() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let active = true;
    getUserSettings()
      .then((settings) => active && setState({ kind: 'ready', settings }))
      .catch(() => active && setState({ kind: 'unavailable' }));
    return () => {
      active = false;
    };
  }, []);

  return (
    <Card aria-labelledby="goals-title" role="region">
      <CardHeader>
        <CardTitle>
          <h2 id="goals-title">Metas</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {state.kind === 'loading' && <p className="text-sm text-muted-foreground">Cargando metas…</p>}
        {state.kind === 'unavailable' && (
          <p className="text-sm text-muted-foreground">No se pudieron cargar tus metas</p>
        )}
        {state.kind === 'ready' && <GoalsForm initial={state.settings} />}
      </CardContent>
    </Card>
  );
}

function GoalsForm({ initial }: { initial: UserSettings }) {
  const [saved, setSaved] = useState(() => textsOf(initial));
  const [texts, setTexts] = useState(saved);
  const [invalid, setInvalid] = useState<Goal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  function change(goal: Goal, text: string) {
    setTexts((current) => ({ ...current, [goal]: text }));
    setInvalid(null);
    setError(null);
    setDone(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const patch: Partial<Record<Goal, number | null>> = {};
    for (const { goal, label, parse, refuses } of FIELDS) {
      if (texts[goal].trim() === saved[goal]) continue;
      const value = parse(texts[goal].trim());
      // JSON would turn NaN into null, and a null limit deletes the saved one.
      if (Number.isNaN(value)) {
        setInvalid(goal);
        setError(`Escribe un número en ${label}`);
        return;
      }
      if (value !== null && refuses?.(value)) {
        setInvalid(goal);
        setError(OUT_OF_RANGE);
        return;
      }
      patch[goal] = value;
    }

    setBusy(true);
    setError(null);
    try {
      const next = textsOf(await updateUserSettings(patch as Partial<UserSettings>));
      setSaved(next);
      setTexts(next);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiCallError && err.code === 'INVALID_PAYLOAD' ? OUT_OF_RANGE : FALLBACK);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
      <div>
        {FIELDS.map(({ goal, label, unit, inputMode, placeholder, hint }) => (
          <div key={goal} className="border-t border-border">
            <div className="flex min-h-15 items-center justify-between gap-3 py-1.5">
              <Label htmlFor={goal} className="text-[15px] font-normal">
                {label}
              </Label>
              <span className="flex items-center gap-2">
                <Input
                  id={goal}
                  inputMode={inputMode}
                  autoComplete="off"
                  placeholder={placeholder}
                  value={texts[goal]}
                  onChange={(event) => change(goal, event.target.value)}
                  aria-invalid={invalid === goal}
                  aria-describedby={hint ? `${goal}-unit ${goal}-hint` : `${goal}-unit`}
                  className="w-26 text-right tabular-nums"
                />
                <span id={`${goal}-unit`} className="w-14 text-[13px] text-muted-foreground">
                  {unit}
                </span>
              </span>
            </div>
            {hint && (
              <p id={`${goal}-hint`} className="pb-1 text-[13px] leading-normal text-muted-foreground">
                {hint}
              </p>
            )}
          </div>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-field bg-destructive px-3 py-2 text-sm text-destructive-foreground">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy}>
          Guardar
        </Button>
        {done && (
          <p role="status" className="text-sm text-muted-foreground">
            Guardado
          </p>
        )}
      </div>
    </form>
  );
}
