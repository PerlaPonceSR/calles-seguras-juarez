import { Route, Routes } from "react-router-dom";
import ProtectedRoute from "./auth/ProtectedRoute";
import Layout from "./components/Layout";
import Acceso from "./pages/Acceso";
import AdminColonias from "./pages/AdminColonias";
import AdminCuadrillas from "./pages/AdminCuadrillas";
import AdminUsuarios from "./pages/AdminUsuarios";
import Asignados from "./pages/Asignados";
import Bandeja from "./pages/Bandeja";
import Consultas from "./pages/Consultas";
import DetalleReporte from "./pages/DetalleReporte";
import Gestion from "./pages/Gestion";
import Inicio from "./pages/Inicio";
import MisReportes from "./pages/MisReportes";
import NoEncontrada from "./pages/NoEncontrada";
import Privacidad from "./pages/Privacidad";
import ReportarBache from "./pages/ReportarBache";
import ReportarEncharcamiento from "./pages/ReportarEncharcamiento";
import Tablero from "./pages/Tablero";
import Zona from "./pages/Zona";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Públicas */}
        <Route index element={<Inicio />} />
        <Route path="zona" element={<Zona />} />
        <Route path="consultas" element={<Consultas />} />
        <Route path="reporte/:folio" element={<DetalleReporte />} />
        <Route path="acceso" element={<Acceso />} />
        <Route path="registro" element={<Acceso />} />
        <Route path="privacidad" element={<Privacidad />} />

        {/* Con sesión */}
        <Route path="reportar/bache" element={<ProtectedRoute roles={["ciudadano", "moderador", "coordinador"]}><ReportarBache /></ProtectedRoute>} />
        <Route path="reportar/encharcamiento" element={<ProtectedRoute roles={["ciudadano", "moderador", "coordinador"]}><ReportarEncharcamiento /></ProtectedRoute>} />
        <Route path="mis-reportes" element={<ProtectedRoute roles={["ciudadano", "moderador", "coordinador"]}><MisReportes /></ProtectedRoute>} />

        {/* Moderación y gestión */}
        <Route path="moderacion" element={<ProtectedRoute roles={["moderador", "coordinador"]}><Bandeja /></ProtectedRoute>} />
        <Route path="gestion/:folio" element={<ProtectedRoute roles={["moderador", "coordinador", "enlace"]}><Gestion /></ProtectedRoute>} />
        <Route path="asignados" element={<ProtectedRoute roles={["enlace"]}><Asignados /></ProtectedRoute>} />

        {/* Administración (solo coordinador; el servidor también lo verifica) */}
        <Route path="admin/tablero" element={<ProtectedRoute roles={["coordinador"]}><Tablero /></ProtectedRoute>} />
        <Route path="admin/colonias" element={<ProtectedRoute roles={["coordinador"]}><AdminColonias /></ProtectedRoute>} />
        <Route path="admin/usuarios" element={<ProtectedRoute roles={["coordinador"]}><AdminUsuarios /></ProtectedRoute>} />
        <Route path="admin/cuadrillas" element={<ProtectedRoute roles={["coordinador"]}><AdminCuadrillas /></ProtectedRoute>} />

        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  );
}
