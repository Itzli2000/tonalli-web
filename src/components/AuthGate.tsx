import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { getMe, logout, type Me } from '@/api/auth';
import { Card } from '@/components/ui/card';
import { LoginForm } from './LoginForm';
import { Main } from './Main';
import { ScreenTitle } from './ScreenTitle';

type State = { kind: 'checking' } | { kind: 'signedOut' } | { kind: 'signedIn'; me: Me } | { kind: 'unavailable' };

const SignOut = createContext<() => void>(() => {});

/** Ends the session and goes back to the login. For anything inside AuthGate. */
export const useSignOut = () => use(SignOut);

/** Shows its children, a Main among them, only to the signed-in user; otherwise a Main with the login form. */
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

  if (state.kind === 'checking') return <Notice>Comprobando tu sesión…</Notice>;
  if (state.kind === 'unavailable') return <Notice>API no disponible</Notice>;
  if (state.kind === 'signedOut') {
    return (
      <Main>
        <div className="flex flex-col gap-2 px-2">
          <ScreenTitle>Inicia sesión</ScreenTitle>
          <p className="text-muted-foreground">Tu salud y tus entrenos, en un solo lugar.</p>
        </div>
        <Card className="w-full max-w-xl p-5">
          <LoginForm onSignedIn={(me) => setState({ kind: 'signedIn', me })} />
        </Card>
      </Main>
    );
  }

  const signOut = () => void logout().finally(() => setState({ kind: 'signedOut' }));
  return <SignOut value={signOut}>{children}</SignOut>;
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <Main>
      <p className="px-2 text-sm text-muted-foreground">{children}</p>
    </Main>
  );
}
