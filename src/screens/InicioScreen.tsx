import { Link } from 'react-router';
import { ScreenTitle } from '@/components/ScreenTitle';

/** Placeholder until the real screen (M6a, Task 8). */
export function InicioScreen() {
  return (
    <div className="flex flex-col gap-2 px-2">
      <ScreenTitle>Inicio</ScreenTitle>
      <p className="text-muted-foreground">Aquí vas a ver tu resumen. Mientras tanto, revisa tus metas.</p>
      <Link to="/ajustes" className="flex min-h-11 items-center self-start text-link underline underline-offset-4">
        Ajustes
      </Link>
    </div>
  );
}
