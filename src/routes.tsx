import { createRoutesFromElements, Navigate, Route } from 'react-router';
import { AppShell } from './components/AppShell';
import { ActividadScreen } from './screens/ActividadScreen';
import { AjustesScreen } from './screens/AjustesScreen';
import { InicioScreen } from './screens/InicioScreen';

/** Every screen is a child of AppShell, so moving between them keeps the header and the session. */
export const routes = createRoutesFromElements(
  <Route element={<AppShell />}>
    <Route index element={<InicioScreen />} />
    <Route path="actividad" element={<ActividadScreen />} />
    <Route path="ajustes" element={<AjustesScreen />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Route>,
);
