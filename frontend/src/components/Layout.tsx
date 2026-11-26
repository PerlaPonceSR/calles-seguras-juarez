import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import type { Clima } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { ROLES } from "../lib/format";
import { Icono, btnSecundario } from "./ui";

interface Enlace {
  to: string;
  texto: string;
  end?: boolean;
}

function enlacesDe(rol: string | null): Enlace[] {
  const base: Enlace[] = [
    { to: "/", texto: "Inicio", end: true },
    { to: "/zona", texto: "¿Cómo está mi zona?" },
    { to: "/consultas", texto: "Consultar reportes" },
  ];
  if (!rol) return base;
  if (rol === "enlace") return [...base, { to: "/asignados", texto: "Mis asignados" }];
  const extra: Enlace[] = [
    { to: "/reportar/bache", texto: "Reportar bache" },
    { to: "/reportar/encharcamiento", texto: "Reportar encharcamiento" },
    { to: "/mis-reportes", texto: "Mis reportes" },
  ];
  if (rol === "moderador" || rol === "coordinador") extra.push({ to: "/moderacion", texto: "Bandeja" });
  if (rol === "coordinador") {
    extra.push(
      { to: "/admin/tablero", texto: "Tablero" },
      { to: "/admin/colonias", texto: "Colonias" },
      { to: "/admin/usuarios", texto: "Usuarios" },
      { to: "/admin/cuadrillas", texto: "Cuadrillas" },
    );
  }
  return [...base, ...extra];
}

function AvisoLluvia() {
  const [clima, setClima] = useState<Clima | null>(null);
  useEffect(() => {
    const ac = new AbortController();
    api<Clima>("/clima", { signal: ac.signal })
      .then(setClima)
      .catch(() => undefined);
    return () => ac.abort();
  }, []);
  if (!clima) return null;
  if (!clima.disponible) {
    return (
      <p className="bg-surface-container px-4 py-2 text-center text-body-sm text-on-surface-variant" role="status">
        Pronóstico no disponible
      </p>
    );
  }
  if (!clima.mostrar) return null;
  return (
    <div className="bg-secondary-container px-4 py-2 text-center text-body-md text-on-secondary-container" role="status">
      <Icono nombre="rainy" className="mr-1 align-middle" />
      Se espera lluvia en Ciudad Juárez en las próximas 12 horas ({clima.probabilidad}% de probabilidad).{" "}
      <Link to="/zona" className="font-semibold underline">
        Revisa tu zona antes de salir
      </Link>
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const ubicacion = useLocation();
  const [menu, setMenu] = useState(false);

  useEffect(() => setMenu(false), [ubicacion.pathname]);

  const salir = async () => {
    await logout();
    navigate("/", { replace: true });
  };

  const claseEnlace = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-body-md transition ${isActive ? "bg-surface-container-highest text-primary font-semibold" : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"}`;

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-primary-container focus:px-3 focus:py-2 focus:text-on-primary">
        Saltar al contenido
      </a>
      <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2" aria-label="Calles Seguras Juárez, ir al inicio">
            <Icono nombre="add_road" className="text-[28px] text-primary" />
            <span className="font-headline-sm text-headline-sm text-on-surface">Calles Seguras</span>
          </Link>

          <div className="hidden items-center gap-3 lg:flex">
            {user ? (
              <>
                <span className="text-right text-body-sm leading-tight">
                  <span className="block font-semibold text-on-surface">{user.nombre}</span>
                  <span className="block text-on-surface-variant">{ROLES[user.rol]}</span>
                </span>
                <button type="button" onClick={salir} className={btnSecundario}>
                  <Icono nombre="logout" /> Cerrar sesión
                </button>
              </>
            ) : (
              <>
                <Link to="/acceso" className={btnSecundario}>
                  Iniciar sesión
                </Link>
                <Link to="/registro" className="rounded-lg bg-primary-container px-4 py-2 font-label-md text-on-primary hover:brightness-110">
                  Crear cuenta
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-lg border border-outline-variant p-2 lg:hidden"
            aria-expanded={menu}
            aria-controls="menu-principal"
            aria-label={menu ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setMenu((m) => !m)}
          >
            <Icono nombre={menu ? "close" : "menu"} />
          </button>
        </div>

        <nav
          id="menu-principal"
          aria-label="Principal"
          className={`${menu ? "block" : "hidden"} border-t border-outline-variant lg:block lg:border-t-0`}
        >
          <ul className="mx-auto flex max-w-6xl flex-col gap-1 px-4 pb-3 lg:flex-row lg:flex-wrap lg:pb-2">
            {enlacesDe(user?.rol ?? null).map((e) => (
              <li key={e.to}>
                <NavLink to={e.to} end={e.end} className={claseEnlace}>
                  {e.texto}
                </NavLink>
              </li>
            ))}
            <li className="mt-2 flex flex-col gap-2 border-t border-outline-variant pt-3 lg:hidden">
              {user ? (
                <>
                  <span className="text-body-sm text-on-surface-variant">
                    {user.nombre} · {ROLES[user.rol]}
                  </span>
                  <button type="button" onClick={salir} className={btnSecundario}>
                    <Icono nombre="logout" /> Cerrar sesión
                  </button>
                </>
              ) : (
                <div className="flex gap-2">
                  <Link to="/acceso" className={`${btnSecundario} flex-1`}>
                    Iniciar sesión
                  </Link>
                  <Link to="/registro" className="flex-1 rounded-lg bg-primary-container px-4 py-2 text-center font-label-md text-on-primary">
                    Crear cuenta
                  </Link>
                </div>
              )}
            </li>
          </ul>
        </nav>
        <AvisoLluvia />
      </header>

      <main id="contenido" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-body-sm text-on-surface-variant sm:flex-row">
          <p>Calles Seguras Juárez · Proyecto académico (AEB-1055, ITCJ)</p>
          <Link to="/privacidad" className="underline hover:text-on-surface">
            Aviso de privacidad
          </Link>
        </div>
      </footer>
    </div>
  );
}
