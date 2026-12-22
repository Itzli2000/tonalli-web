import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { getMe, logout, type Me } from '@/api/auth';
import { SESSION_EXPIRED } from '@/api/http';
import { Card } from '@/components/ui/card';
import { syncTheme } from '@/theme/theme';
import { AnimatedLogo } from './AnimatedLogo';
import { LoginForm } from './LoginForm';
import { Main } from './Main';
import { ScreenTitle } from './ScreenTitle';

type State = { kind: 'checking' } | { kind: 'signedOut' } | { kind: 'signedIn'; me: Me } | { kind: 'unavailable' };

const Session = createContext<{ me: Me; signOut: () => void } | null>(null);

function useSession() {
  const session = use(Session);
  if (!session) throw new Error('There is a session only inside AuthGate');
  return session;
}

/** The signed-in user. For anything inside AuthGate. */
export const useMe = (): Me => useSession().me;

/** Ends the session and goes back to the login. For anything inside AuthGate. */
export const useSignOut = () => useSession().signOut;

/** React calls it when the login appears. What had the focus is gone, and here a screen reader says what this is. */
const takeFocus = (title: HTMLElement | null) => title?.focus();

/**
 * Shows its children, a Main among them, only to the signed-in user; otherwise a Main with the login form.
 * When a session expires the address does not change, so signing in opens the same screen again, with
 * fresh data. After signing out on purpose, it opens Inicio.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ kind: 'checking' });
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    getMe()
      .then((me) => active && setState(me ? { kind: 'signedIn', me } : { kind: 'signedOut' }))
      .catch(() => active && setState({ kind: 'unavailable' }));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const showLogin = () => setState({ kind: 'signedOut' });
    window.addEventListener(SESSION_EXPIRED, showLogin);
    return () => window.removeEventListener(SESSION_EXPIRED, showLogin);
  }, []);

  const signedIn = state.kind === 'signedIn';
  useEffect(() => {
    if (signedIn) void syncTheme();
  }, [signedIn]);

  if (state.kind === 'checking') return <Notice>Comprobando tu sesión…</Notice>;
  if (state.kind === 'unavailable') return <Notice>API no disponible</Notice>;
  if (state.kind === 'signedOut') {
    return (
      <Main>
        <div data-login className="flex flex-col items-center gap-2 px-2 pb-2 text-center">
          <AnimatedLogo className="mb-4 h-30 lg:h-36" />
          <ScreenTitle ref={takeFocus}>Inicia sesión</ScreenTitle>
          <p className="text-muted-foreground">Tu salud y tus entrenos, en un solo lugar.</p>
        </div>
        <Card className="w-full max-w-xl self-center p-5">
          <LoginForm onSignedIn={(me) => setState({ kind: 'signedIn', me })} />
        </Card>
      </Main>
    );
  }

  const signOut = () =>
    void logout().finally(() => {
      setState({ kind: 'signedOut' });
      void navigate('/', { replace: true });
    });
  return <Session value={{ me: state.me, signOut }}>{children}</Session>;
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <Main>
      <p className="px-2 text-sm text-muted-foreground">{children}</p>
    </Main>
  );
}
