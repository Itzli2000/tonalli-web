import { useEffect, useState, type ReactNode } from 'react';
import { getMe, logout, type Me } from '@/api/auth';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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

  if (state.kind === 'checking') return <p className="px-2 text-sm text-muted-foreground">Comprobando tu sesión…</p>;
  if (state.kind === 'unavailable') return <p className="px-2 text-sm text-muted-foreground">API no disponible</p>;
  if (state.kind === 'signedOut') {
    return (
      <>
        <div className="flex flex-col gap-2 px-2">
          <h2 className="font-display text-[30px] leading-tight font-normal">Inicia sesión</h2>
          <p className="text-muted-foreground">Tu salud y tus entrenos, en un solo lugar.</p>
        </div>
        <Card className="p-5">
          <LoginForm onSignedIn={(me) => setState({ kind: 'signedIn', me })} />
        </Card>
      </>
    );
  }

  return (
    <>
      {children}
      <Button
        variant="ghost"
        className="self-start text-muted-foreground"
        onClick={() => logout().finally(() => setState({ kind: 'signedOut' }))}
      >
        Cerrar sesión
      </Button>
    </>
  );
}
