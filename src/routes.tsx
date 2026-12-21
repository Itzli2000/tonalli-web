import { Navigate, Route, Routes } from 'react-router';
import { AppShell } from './components/AppShell';
import { AjustesScreen } from './screens/AjustesScreen';
import { InicioScreen } from './screens/InicioScreen';

/** Every screen is a child of AppShell, so moving between them keeps the header and the session. */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<InicioScreen />} />
        <Route path="ajustes" element={<AjustesScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
