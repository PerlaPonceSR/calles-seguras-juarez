import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import type { Rol } from "../api/types";
import { Spinner } from "../components/ui";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ roles, children }: { roles?: Rol[]; children: ReactNode }) {
  const { user, cargando } = useAuth();
  const ubicacion = useLocation();

  if (cargando) return <Spinner texto="Verificando tu sesión…" />;
  if (!user) return <Navigate to="/acceso" state={{ desde: ubicacion.pathname }} replace />;
  if (roles && !roles.includes(user.rol)) {
    return (
      <section className="mx-auto max-w-xl py-16 text-center" aria-labelledby="sin-permiso">
        <span className="material-symbols-outlined text-[48px] text-error" aria-hidden="true">
          lock
        </span>
        <h1 id="sin-permiso" className="mt-3 font-headline-md text-headline-md text-secondary-fixed">
          No tienes permiso para ver esta pantalla
        </h1>
        <p className="mt-2 text-on-surface-variant">Tu rol actual no incluye esta función.</p>
        <Link to="/" className="mt-6 inline-block rounded-xl bg-primary-container px-5 py-3 font-label-md text-label-md text-on-primary shadow-glow transition-all hover:bg-primary-container/85 active:scale-95">
          Volver al inicio
        </Link>
      </section>
    );
  }
  return <>{children}</>;
}
