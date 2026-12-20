import { AuthGate } from './components/AuthGate';
import { HealthStatus } from './components/HealthStatus';
import { HevySettings } from './components/HevySettings';

export function App() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-6">
      <header className="flex flex-col gap-3">
        <h1 className="font-display text-5xl font-light">Tonalli</h1>
        <p className="text-muted-foreground">Tu salud y tus entrenos, en un solo lugar.</p>
      </header>
      <AuthGate>
        <HealthStatus />
        <HevySettings />
      </AuthGate>
    </main>
  );
}
