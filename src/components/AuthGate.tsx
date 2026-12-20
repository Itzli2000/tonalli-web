import { useEffect, useState, type ReactNode } from 'react';
import { getMe, logout, type Me } from '../api/auth';
import { LoginForm } from './LoginForm';

type State = { kind: 'checking' } | { kind: 'signedOut' } | { kind: 'signedIn'; me: Me } | { kind: 'unavailable' };

/** Shows its children only to the signed-in user; otherwise the login form. */
export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ kind: 'checking' });

  useEffect(() => {
    let active = true;
    getMe()
      .then((me) => active && setState(me ? { kind: 'signedIn', me } : { kind: 'signedOut' }))
      .catch(() => active && setState({ kind: 'unavailable' }));
    return () => {
      active = false;
    };
  }, []);

  if (state.kind === 'checking') return <p className="text-sm text-muted-foreground">Comprobando tu sesión…</p>;
  if (state.kind === 'unavailable') return <p className="text-sm text-muted-foreground">API no disponible</p>;
  if (state.kind === 'signedOut') return <LoginForm onSignedIn={(me) => setState({ kind: 'signedIn', me })} />;

  return (
    <>
      {children}
      <button
        type="button"
        onClick={() => logout().finally(() => setState({ kind: 'signedOut' }))}
        className="min-h-11 self-start text-sm text-muted-foreground underline"
      >
        Cerrar sesión
      </button>
    </>
  );
}
