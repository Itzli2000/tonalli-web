import { useEffect, useState, type FormEvent } from 'react';
import { ApiCallError } from '../api/http';
import { getHevySettings, removeHevyKey, saveHevyKey, type HevySettings as Settings } from '../api/settings';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'ready'; settings: Settings };

const MESSAGES: Partial<Record<string, string>> = {
  INVALID_HEVY_KEY: 'La llave no es válida',
  HEVY_UNAVAILABLE: 'Hevy no responde, intenta más tarde',
};
const FALLBACK = 'No se pudo guardar. Intenta de nuevo.';
const NOT_CONFIGURED: Settings = { configured: false, last4: null, hevyUsername: null };

/** Connects Hevy with the user's personal API key. The key goes to the API once and never comes back. */
export function HevySettings() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let active = true;
    getHevySettings()
      .then((settings) => active && setState({ kind: 'ready', settings }))
      .catch(() => active && setState({ kind: 'unavailable' }));
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const apiKey = String(new FormData(form).get('apiKey')).trim();
    if (!apiKey) return;
    setBusy(true);
    setError(null);
    try {
      setState({ kind: 'ready', settings: await saveHevyKey(apiKey) });
      form.reset();
    } catch (err) {
      setError((err instanceof ApiCallError && err.code && MESSAGES[err.code]) || FALLBACK);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    setBusy(true);
    setError(null);
    try {
      await removeHevyKey();
      setState({ kind: 'ready', settings: NOT_CONFIGURED });
    } catch {
      setError('No se pudo quitar. Intenta de nuevo.');
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  if (state.kind === 'loading') return <p className="text-sm text-muted-foreground">Cargando Hevy…</p>;
  if (state.kind === 'unavailable') return <p className="text-sm text-muted-foreground">No se pudo cargar Hevy</p>;

  const { settings } = state;
  const field = 'rounded-field border border-border bg-card px-3 py-2.5 text-base text-foreground';
  const secondary = 'min-h-11 rounded-field border border-border px-4 text-sm disabled:opacity-60';
  return (
    <section aria-labelledby="hevy-title" className="flex flex-col gap-4 rounded-box border border-border bg-card p-5">
      <h2 id="hevy-title" className="font-display text-2xl">
        Hevy
      </h2>
      <p className="text-sm text-muted-foreground">
        {settings.configured
          ? `Conectado como ${settings.hevyUsername} · termina en ${settings.last4}`
          : 'Hevy no está conectado'}
      </p>

      <form onSubmit={handleSave} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          API key de Hevy
          <input name="apiKey" type="password" autoComplete="off" spellCheck={false} required className={field} />
        </label>
        <p className="text-xs text-muted-foreground">
          La encuentras en Hevy → Settings → Developer. Se guarda cifrada y no se vuelve a mostrar.
        </p>
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 self-start rounded-field bg-primary px-4 font-medium text-primary-foreground disabled:opacity-60"
        >
          Guardar
        </button>
      </form>

      {error && (
        <p role="alert" className="rounded-field bg-destructive px-3 py-2 text-sm text-destructive-foreground">
          {error}
        </p>
      )}

      {settings.configured &&
        (confirming ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm">¿Quitar la llave de Hevy?</p>
            <button type="button" disabled={busy} onClick={handleRemove} className={secondary}>
              Sí, quitar
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)} className={secondary}>
              Cancelar
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className={`${secondary} self-start`}>
            Quitar
          </button>
        ))}
    </section>
  );
}
