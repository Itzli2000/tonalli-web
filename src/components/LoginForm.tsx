import { useState, type FormEvent } from 'react';
import { login, type Me } from '../api/auth';
import { ApiCallError } from '../api/http';

const MESSAGES: Partial<Record<string, string>> = {
  INVALID_CREDENTIALS: 'Correo o contraseña incorrectos',
  RATE_LIMITED: 'Demasiados intentos. Espera un minuto.',
};
const FALLBACK = 'No se pudo iniciar sesión. Intenta de nuevo.';

/** Email and password form. The API decides; the browser only checks the obvious. */
export function LoginForm({ onSignedIn }: { onSignedIn: (me: Me) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSending(true);
    setError(null);
    try {
      onSignedIn(await login(String(form.get('email')), String(form.get('password'))));
    } catch (err) {
      setError((err instanceof ApiCallError && err.code && MESSAGES[err.code]) || FALLBACK);
      setSending(false);
    }
  }

  const field = 'rounded-field border border-border bg-card px-3 py-2.5 text-base text-foreground';
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        Correo
        <input name="email" type="email" autoComplete="email" required className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Contraseña
        <input name="password" type="password" autoComplete="current-password" required minLength={12} className={field} />
      </label>
      {error && (
        <p role="alert" className="rounded-field bg-destructive px-3 py-2 text-sm text-destructive-foreground">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={sending}
        className="min-h-11 rounded-field bg-primary px-4 font-medium text-primary-foreground disabled:opacity-60"
      >
        Entrar
      </button>
    </form>
  );
}
