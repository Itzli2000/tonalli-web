import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';

/** What the router shows instead of a screen that breaks. */
export function ErrorScreen() {
  return (
    <Empty role="alert">
      <EmptyHeader>
        <EmptyTitle>
          <h1>Algo salió mal</h1>
        </EmptyTitle>
        <EmptyDescription>No se pudo mostrar esta pantalla.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={() => window.location.reload()}>Recargar</Button>
      </EmptyContent>
    </Empty>
  );
}
