import { createRoutesFromElements, Navigate, Route } from 'react-router';
import { AppShell } from './components/AppShell';
import { ErrorScreen } from './components/ErrorScreen';
import { ActividadScreen } from './screens/ActividadScreen';
import { AjustesScreen } from './screens/AjustesScreen';
import { CuerpoScreen } from './screens/CuerpoScreen';
import { EjercicioScreen } from './screens/EjercicioScreen';
import { EntrenosScreen } from './screens/EntrenosScreen';
import { InformeScreen } from './screens/InformeScreen';
import { InicioScreen } from './screens/InicioScreen';

/** Every screen is a child of AppShell, so moving between them keeps the header and the session. */
export const routes = createRoutesFromElements(
  <Route element={<AppShell />} errorElement={<main className="flex min-h-dvh"><ErrorScreen /></main>}>
    {/* A screen that breaks leaves the navigation in place. The one above is for the shell itself. */}
    <Route errorElement={<ErrorScreen />}>
      <Route index element={<InicioScreen />} />
      <Route path="cuerpo" element={<CuerpoScreen />} />
      <Route path="actividad" element={<ActividadScreen />} />
      <Route path="entrenos" element={<EntrenosScreen />} />
      <Route path="entrenos/ejercicios/:templateId" element={<EjercicioScreen />} />
      <Route path="ajustes" element={<AjustesScreen />} />
      <Route path="informe" element={<InformeScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Route>,
);
