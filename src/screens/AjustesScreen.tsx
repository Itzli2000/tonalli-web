import { useState } from 'react';
import { DeleteDataSettings } from '@/components/DeleteDataSettings';
import { GoalsSettings } from '@/components/GoalsSettings';
import { HealthStatus } from '@/components/HealthStatus';
import { HevySettings } from '@/components/HevySettings';
import { ScreenTitle } from '@/components/ScreenTitle';
import { SourcesSettings } from '@/components/SourcesSettings';
import { StagesSettings } from '@/components/StagesSettings';

export function AjustesScreen() {
  // A deletion starts the sources over: the rows and the upload summary on screen are of data that is gone,
  // or may be gone when its answer was lost.
  const [deletions, setDeletions] = useState(0);
  const reloadSources = () => setDeletions((current) => current + 1);
  return (
    <>
      <div className="flex flex-col gap-2 px-2">
        <ScreenTitle>Ajustes</ScreenTitle>
        <HealthStatus />
      </div>
      <SourcesSettings key={deletions} />
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <HevySettings />
        <GoalsSettings />
      </div>
      <StagesSettings />
      <DeleteDataSettings onDeleted={reloadSources} onUnconfirmed={reloadSources} />
    </>
  );
}
