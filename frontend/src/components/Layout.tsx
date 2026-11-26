import { useEffect, useState, type FormEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import type { Clima, Rol } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { ROLES } from "../lib/format";
import { Icono, btnSecundario } from "./ui";

interface Item {
  to: string;
  texto: string;
  icono: string;
  end?: boolean;
}
interface Grupo {
  etiqueta: string;
  items: Item[];
}

/** Menú lateral por rol: los mismos enlaces de siempre, agrupados como en el diseño. */
function gruposDe(rol: Rol | null): Grupo[] {
  const publico: Grupo = {
    etiqueta: "Consulta pública",
    items: [
      { to: "/", texto: "Inicio", icono: "home", end: true },
      { to: "/zona", texto: "¿Cómo está mi zona?", icono: "travel_explore" },
      { to: "/consultas", texto: "Consultar reportes", icono: "list_alt" },
    ],
  };
  if (!rol) return [publico];
  if (rol === "enlace") {
    return [publico, { etiqueta: "Enlace municipal", items: [{ to: "/asignados", texto: "Mis asignados", icono: "assignment" }] }];
  }
  const ciudadano: Grupo = {
    etiqueta: "Vigilancia cívica",
    items: [
      { to: "/reportar/bache", texto: "Reportar bache", icono: "report" },
      { to: "/reportar/encharcamiento", texto: "Reportar encharcamiento", icono: "water_drop" },
      { to: "/mis-reportes", texto: "Mis reportes", icono: "folder_open" },
    ],
  };
  const grupos = [publico, ciudadano];
  if (rol === "moderador" || rol === "coordinador") {
    const operativo: Item[] = [{ to: "/moderacion", texto: "Bandeja", icono: "inbox" }];
    if (rol === "coordinador") {
      operativo.push(
        { to: "/admin/tablero", texto: "Tablero", icono: "monitoring" },
        { to: "/admin/colonias", texto: "Colonias", icono: "location_city" },
        { to: "/admin/usuarios", texto: "Usuarios", icono: "group" },
        { to: "/admin/cuadrillas", texto: "Cuadrillas", icono: "engineering" },
      );
    }
    grupos.push({ etiqueta: "Mesa operativa", items: operativo });
  }
  return grupos;
}

function PildoraClima({ clima, className = "" }: { clima: Clima | null; className?: string }) {
  if (!clima) return null;
  if (!clima.disponible) {
    return (
      <span
        role="status"
        className={`items-center gap-2 rounded-full border border-outline-variant/30 bg-surface-container-high px-3.5 py-1.5 text-secondary ${className}`}
      >
        <Icono nombre="cloud_off" className="text-[18px]" />
        <span className="font-label-md text-label-md text-on-surface">Pronóstico no disponible</span>
      </span>
    );
  }
  if (!clima.mostrar) return null;
  return (
    <Link
      to="/zona"
      role="status"
      className={`items-center gap-2.5 rounded-full border border-outline-variant/30 bg-surface-container-high px-3.5 py-1.5 text-secondary transition-all hover:shadow-glow ${className}`}
    >
      <Icono nombre="rainy" className="text-[18px]" />
      <span className="font-label-md text-label-md text-on-surface">Lluvia {clima.probabilidad}% · próximas 12 h</span>
      <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-secondary" aria-hidden="true" />
      <span className="font-label-gold-tag text-label-gold-tag uppercase text-secondary">Revisa tu zona</span>
    </Link>
  );
}

function Marca({ operativo }: { operativo: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-3" aria-label="Calles Seguras Juárez, ir al inicio">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-container text-secondary shadow-[0_0_15px_rgba(163,205,220,0.20)]">
        <Icono nombre="shield" className="text-[22px]" />
      </span>
      <span className="flex flex-col">
        <span className="font-headline-md text-headline-sm leading-none tracking-tight text-secondary-fixed">Calles Seguras</span>
        <span className="mt-1 font-label-gold-tag text-label-gold-tag uppercase leading-none tracking-[0.2em] text-secondary">
          {operativo ? "Mesa operativa" : "Juárez, Chih."}
        </span>
      </span>
    </Link>
  );
}

/** Pantallas de acceso (index.html del diseño): cabecera simple y contenido a pantalla completa. */
function MarcoAcceso() {
  return (
    <div className="min-h-dvh bg-surface font-body-md text-on-surface">
      <header className="fixed inset-x-0 top-0 z-50 bg-surface/90 shadow-[0_1px_8px_rgba(0,0,0,0.4)] backdrop-blur-md">
        <div className="flex h-16 w-full items-center justify-between px-4 lg:px-6">
          <Link to="/" className="group flex items-center gap-2" aria-label="Calles Seguras Juárez, ir al inicio">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-on-primary">
              <Icono nombre="shield" className="text-[20px]" />
            </span>
            <span className="flex flex-col">
              <span className="font-jakarta text-[16px] font-bold leading-tight tracking-tight text-on-surface">Calles Seguras</span>
              <span className="font-jakarta text-[11px] font-bold uppercase leading-tight tracking-[0.06em] text-secondary">Juárez, Chih.</span>
            </span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-jakarta text-[14px] font-semibold text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
          >
            <Icono nombre="arrow_back" className="text-[18px]" />
            Regresa al inicio
          </Link>
        </div>
      </header>
      <main id="contenido" className="w-full pt-16">
        <Outlet />
      </main>
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const ubicacion = useLocation();
  const [menu, setMenu] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [clima, setClima] = useState<Clima | null>(null);

  useEffect(() => setMenu(false), [ubicacion.pathname]);

  useEffect(() => {
    const ac = new AbortController();
    api<Clima>("/clima", { signal: ac.signal })
      .then(setClima)
      .catch(() => undefined);
    return () => ac.abort();
  }, []);

  const salir = async () => {
    await logout();
    navigate("/", { replace: true });
  };

  const buscar = (e: FormEvent) => {
    e.preventDefault();
    const q = busqueda.trim();
    navigate(q ? `/consultas?q=${encodeURIComponent(q)}` : "/consultas");
  };

  if (ubicacion.pathname === "/acceso" || ubicacion.pathname === "/registro") return <MarcoAcceso />;

  const operativo = user?.rol === "moderador" || user?.rol === "coordinador";
  const iniciales = (user?.nombre ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const claseEnlace = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all ${
      isActive
        ? "bg-primary-container font-semibold text-on-primary shadow-glow"
        : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
    }`;

  return (
    <div className="min-h-dvh bg-surface font-body-md text-body-md text-on-surface">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[70] focus:rounded focus:bg-primary-container focus:px-3 focus:py-2 focus:text-on-primary"
      >
        Saltar al contenido
      </a>

      {menu && <div className="fixed inset-0 z-40 bg-surface-container-lowest/70 backdrop-blur-sm lg:hidden" onClick={() => setMenu(false)} aria-hidden="true" />}

      {/* Barra lateral */}
      <aside
        className={`fixed left-0 top-0 z-50 flex h-full flex-col justify-between transition-transform duration-300 lg:translate-x-0 ${
          menu ? "translate-x-0" : "-translate-x-full"
        } ${
          operativo
            ? "w-72 bg-surface-container-lowest shadow-[0_1px_8px_rgba(0,0,0,0.4)]"
            : "w-[260px] border-r border-outline-variant/30 bg-tertiary-container shadow-[4px_0_24px_rgba(0,0,0,0.5)]"
        }`}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className={`flex h-20 shrink-0 items-center justify-between px-5 ${operativo ? "bg-surface-container-low" : "border-b border-outline-variant/20 bg-surface-container-lowest/40"}`}>
            <Marca operativo={operativo} />
            <button
              type="button"
              className="rounded-lg p-1 text-on-surface-variant hover:bg-surface-container-high lg:hidden"
              aria-label="Cerrar menú"
              onClick={() => setMenu(false)}
            >
              <Icono nombre="close" />
            </button>
          </div>

          <nav id="menu-principal" aria-label="Principal" className="flex-1 overflow-y-auto px-3 pb-4 pt-5">
            {gruposDe(user?.rol ?? null).map((g, i) => (
              <div key={g.etiqueta} className={i > 0 ? "mt-4 border-t border-outline-variant/20 pt-4" : ""}>
                <span className="mb-2 block px-3 font-label-gold-tag text-label-gold-tag uppercase tracking-[0.14em] text-outline">{g.etiqueta}</span>
                <ul className="flex flex-col gap-1.5">
                  {g.items.map((it) => (
                    <li key={it.to}>
                      <NavLink to={it.to} end={it.end} className={claseEnlace}>
                        <Icono nombre={it.icono} className="text-[20px]" />
                        <span className="font-label-md text-label-md">{it.texto}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {!user && (
              <div className="mt-4 border-t border-outline-variant/20 pt-4">
                <span className="mb-2 block px-3 font-label-gold-tag text-label-gold-tag uppercase tracking-[0.14em] text-outline">Acceso ciudadano</span>
                <ul className="flex flex-col gap-1.5">
                  <li>
                    <NavLink to="/acceso" className={claseEnlace}>
                      <Icono nombre="login" className="text-[20px]" />
                      <span className="font-label-md text-label-md">Iniciar sesión</span>
                    </NavLink>
                  </li>
                  <li>
                    <NavLink to="/registro" className={claseEnlace}>
                      <Icono nombre="person_add" className="text-[20px]" />
                      <span className="font-label-md text-label-md">Crear cuenta</span>
                    </NavLink>
                  </li>
                </ul>
              </div>
            )}
          </nav>
        </div>

        <div className={`shrink-0 border-t border-outline-variant/20 p-4 ${operativo ? "bg-surface-container-lowest" : "bg-surface-container-lowest/60"}`}>
          {user ? (
            <div className="flex flex-col gap-3 rounded-lg border border-outline-variant/30 bg-surface-container-high p-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container font-label-md text-label-md font-bold text-on-primary">
                  {iniciales || "?"}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-label-md text-label-md text-on-surface">{user.nombre}</span>
                  <span className="block font-label-gold-tag text-label-gold-tag uppercase tracking-wider text-secondary">{ROLES[user.rol]}</span>
                </span>
              </div>
              <button type="button" onClick={salir} className={`${btnSecundario} w-full`}>
                <Icono nombre="logout" className="text-[18px]" /> Cerrar sesión
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-1 rounded-lg border border-outline-variant/30 bg-surface-container-high p-3">
              <div className="flex items-center gap-2">
                <Icono nombre="phone_in_talk" className="text-[16px] text-secondary" />
                <span className="font-label-gold-tag text-label-gold-tag uppercase text-secondary">Protección Civil</span>
              </div>
              <p className="font-body-sm text-body-sm tracking-wide text-on-surface-variant">Emergencias: 911</p>
            </div>
          )}
        </div>
      </aside>

      {/* Cabecera superior */}
      <header
        className={`fixed left-0 right-0 top-0 z-30 flex h-20 items-center justify-between gap-4 px-4 sm:px-8 lg:z-40 ${
          operativo
            ? "bg-surface/80 shadow-[0_1px_8px_rgba(0,0,0,0.3)] backdrop-blur-xl lg:left-72"
            : "border-b border-outline-variant/25 bg-tertiary-container/90 shadow-[0_4px_20px_rgba(0,0,0,0.35)] backdrop-blur-md lg:left-[260px]"
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            className="rounded-lg bg-surface-container-high p-2 text-on-surface-variant transition-colors hover:text-on-surface lg:hidden"
            aria-expanded={menu}
            aria-controls="menu-principal"
            aria-label={menu ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setMenu((m) => !m)}
          >
            <Icono nombre={menu ? "close" : "menu"} />
          </button>
          <Link to="/" className="font-headline-sm text-headline-sm tracking-tight text-secondary-fixed lg:hidden" aria-label="Calles Seguras, ir al inicio">
            Calles Seguras
          </Link>
          <form role="search" onSubmit={buscar} className="relative hidden max-w-xl flex-1 items-center md:flex">
            <label htmlFor="busqueda-global" className="sr-only">
              Buscar reportes por calle o folio
            </label>
            <Icono nombre="search" className="pointer-events-none absolute left-4 text-[20px] text-outline" />
            <input
              id="busqueda-global"
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por calle o folio…"
              className="h-11 w-full rounded-full border border-outline-variant/40 bg-surface-container-high pl-11 pr-12 text-on-surface transition-all placeholder:text-on-surface-variant/60 focus:border-secondary focus:outline-none focus:ring-1 focus:ring-secondary focus:shadow-glow"
            />
            <button
              type="submit"
              aria-label="Buscar"
              className="absolute right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-on-secondary-fixed transition-colors hover:bg-secondary-fixed"
            >
              <Icono nombre="arrow_forward" className="text-[18px]" />
            </button>
          </form>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <PildoraClima clima={clima} className="hidden xl:flex" />
          <div className="hidden h-8 w-px bg-outline-variant/30 sm:block" aria-hidden="true" />
          {user ? (
            <div className="flex items-center gap-3">
              <span className="hidden text-right leading-tight sm:block">
                <span className="block font-label-md text-label-md text-on-surface">{user.nombre}</span>
                <span className="block font-label-gold-tag text-label-gold-tag uppercase tracking-wider text-secondary">{ROLES[user.rol]}</span>
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-container font-label-md text-label-md font-bold text-on-primary" aria-hidden="true">
                {iniciales || "?"}
              </span>
              <button
                type="button"
                onClick={salir}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-label-md text-label-md text-secondary shadow-outline transition-all hover:bg-surface-container-high hover:text-secondary-fixed hover:shadow-glow"
                aria-label="Cerrar sesión"
              >
                <Icono nombre="logout" className="text-[18px]" />
                <span className="hidden md:inline">Cerrar sesión</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <Link
                to="/acceso"
                className="rounded-lg px-3.5 py-2 font-label-md text-label-md text-secondary transition-all hover:bg-surface-container-high hover:text-secondary-fixed"
              >
                Iniciar sesión
              </Link>
              <Link
                to="/registro"
                className="hidden rounded-lg bg-primary-container px-3.5 py-2 font-label-md text-label-md text-on-primary shadow-glow transition-all hover:bg-primary-container/80 sm:inline-flex"
              >
                Crear cuenta
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* Contenido */}
      <main id="contenido" className={`min-h-dvh w-full bg-surface pt-20 ${operativo ? "lg:pl-72" : "lg:pl-[260px]"}`}>
        <div className="mx-auto w-full max-w-[1440px] px-6 py-8 lg:px-12">
          <PildoraClima clima={clima} className="mb-6 flex xl:hidden" />
          <Outlet />
          <footer className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-outline-variant/30 pt-8 font-body-sm text-body-sm text-on-surface-variant sm:flex-row sm:items-center">
            <p>Calles Seguras Juárez · Proyecto académico (AEB-1055, ITCJ)</p>
            <Link to="/privacidad" className="underline transition-colors hover:text-secondary">
              Aviso de privacidad
            </Link>
          </footer>
        </div>
      </main>
    </div>
  );
}
