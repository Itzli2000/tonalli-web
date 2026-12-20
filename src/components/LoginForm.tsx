import { useState, type FormEvent } from 'react';
import { login, type Me } from '@/api/auth';
import { ApiCallError } from '@/api/http';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="login-email">Correo</Label>
        <Input id="login-email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="login-password">Contraseña</Label>
        <Input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          minLength={12}
        />
      </div>
      {error && (
        <p role="alert" className="rounded-field bg-destructive px-3 py-2 text-sm text-destructive-foreground">
          {error}
        </p>
      )}
      <Button type="submit" disabled={sending} className="mt-1">
        Entrar
      </Button>
    </form>
  );
}
