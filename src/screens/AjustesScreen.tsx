import { useSignOut } from '@/components/AuthGate';
import { GoalsSettings } from '@/components/GoalsSettings';
import { HealthStatus } from '@/components/HealthStatus';
import { HevySettings } from '@/components/HevySettings';
import { ScreenTitle } from '@/components/ScreenTitle';
import { SourcesSettings } from '@/components/SourcesSettings';
import { StagesSettings } from '@/components/StagesSettings';
import { Button } from '@/components/ui/button';

export function AjustesScreen() {
  const signOut = useSignOut();
  return (
    <>
      <div className="flex flex-col gap-2 px-2">
        <ScreenTitle>Ajustes</ScreenTitle>
        <HealthStatus />
      </div>
      <SourcesSettings />
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <HevySettings />
        <GoalsSettings />
      </div>
      <StagesSettings />
      <Button variant="ghost" className="self-start text-muted-foreground" onClick={signOut}>
        Cerrar sesión
      </Button>
    </>
  );
}
