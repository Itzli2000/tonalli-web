import { useEffect, useState, type FormEvent } from 'react';
import { ApiCallError } from '@/api/http';
import { getHevySettings, removeHevyKey, saveHevyKey, type HevySettings as Settings } from '@/api/settings';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type State = { kind: 'loading' } | { kind: 'unavailable' } | { kind: 'ready'; settings: Settings };

const MESSAGES: Partial<Record<string, string>> = {
  INVALID_HEVY_KEY: 'La llave no es válida',
  HEVY_UNAVAILABLE: 'Hevy no responde, intenta más tarde',
};
const FALLBACK = 'No se pudo guardar. Intenta de nuevo.';
const NOT_CONFIGURED: Settings = { configured: false, last4: null, hevyUsername: null };

/**
 * Connects Hevy with the user's personal API key. The key goes to the API once and never
 * comes back: once connected, the card shows the account and the key's last 4 characters,
 * and the field only appears again to change it.
 */
export function HevySettings() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState(false);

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
    const apiKey = String(new FormData(event.currentTarget).get('apiKey')).trim();
    if (!apiKey) return;
    setBusy(true);
    setError(null);
    try {
      setState({ kind: 'ready', settings: await saveHevyKey(apiKey) });
      setChanging(false);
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
    }
  }

  function cancelChange() {
    setChanging(false);
    setError(null);
  }

  return (
    <Card aria-labelledby="hevy-title" role="region">
      <CardHeader>
        <CardTitle>
          <h2 id="hevy-title">Hevy</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {state.kind === 'loading' && <p className="text-sm text-muted-foreground">Cargando Hevy…</p>}
        {state.kind === 'unavailable' && <p className="text-sm text-muted-foreground">No se pudo cargar Hevy</p>}

        {state.kind === 'ready' && state.settings.configured && (
          <div className="flex flex-col gap-0.5">
            <p className="text-base font-medium">Conectado como {state.settings.hevyUsername}</p>
            <p className="text-sm text-muted-foreground tabular-nums">Llave termina en {state.settings.last4}</p>
          </div>
        )}
        {state.kind === 'ready' && !state.settings.configured && (
          <p className="text-sm text-muted-foreground">Hevy no está conectado</p>
        )}

        {state.kind === 'ready' && (!state.settings.configured || changing) && (
          <form onSubmit={handleSave} className="flex flex-col gap-2">
            <Label htmlFor="hevy-key">API key de Hevy</Label>
            <Input
              id="hevy-key"
              name="apiKey"
              type="password"
              autoComplete="off"
              spellCheck={false}
              required
              aria-describedby="hevy-key-hint"
            />
            <p id="hevy-key-hint" className="text-[13px] leading-snug text-muted-foreground">
              La encuentras en Hevy, en Settings y luego Developer. Se guarda cifrada y no se vuelve a mostrar.
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              <Button type="submit" disabled={busy}>
                {changing ? 'Guardar' : 'Conectar'}
              </Button>
              {changing && (
                <Button type="button" variant="ghost" onClick={cancelChange}>
                  Cancelar
                </Button>
              )}
            </div>
          </form>
        )}

        {error && (
          <p role="alert" className="rounded-field bg-destructive px-3 py-2 text-sm text-destructive-foreground">
            {error}
          </p>
        )}

        {state.kind === 'ready' && state.settings.configured && !changing && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setChanging(true)}>
              Cambiar llave
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" disabled={busy}>
                  Quitar
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Quitar la llave de Hevy?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Tonalli deja de sincronizar tus entrenos. Los que ya tienes se quedan.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={handleRemove} variant="destructive">
                    Sí, quitar
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
