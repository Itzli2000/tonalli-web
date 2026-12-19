import { HealthStatus } from './components/HealthStatus';

export function App() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-3 px-6">
      <h1 className="font-display text-5xl font-light">Tonalli</h1>
      <p className="text-muted-foreground">Tu salud y tus entrenos, en un solo lugar.</p>
      <HealthStatus />
    </main>
  );
}
