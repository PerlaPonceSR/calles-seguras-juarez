import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Aviso, Campo, Icono, aria } from "../components/ui";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const CORREO_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function problemaPassword(p: string): string | undefined {
  if (p.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return "La contraseña debe combinar letras y números.";
  if (new TextEncoder().encode(p).length > 72) return "La contraseña es demasiado larga (máximo 72 caracteres).";
  return undefined;
}

export default function Acceso() {
  const ubicacion = useLocation();
  const registro = ubicacion.pathname === "/registro";
  useDocumentTitle(registro ? "Crear cuenta" : "Iniciar sesión");
  const { user, login, registrar } = useAuth();
  const navigate = useNavigate();
  const destino = (ubicacion.state as { desde?: string } | null)?.desde ?? "/";

  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [acepta, setAcepta] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (user) return <Navigate to={destino} replace />;

  const reglas = [
    { ok: password.length >= 8, texto: "Al menos 8 caracteres" },
    { ok: /[A-Za-z]/.test(password), texto: "Contiene letras" },
    { ok: /\d/.test(password), texto: "Contiene números" },
  ];
  const cumplidas =
    reglas.filter((r) => r.ok).length + (/[A-Z]/.test(password) && /[^A-Za-z0-9]/.test(password) ? 1 : 0);
  const fuerza = ["", "Débil", "Débil", "Buena", "Fuerte"][Math.min(cumplidas, 4)];

  const validar = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (registro) {
      const n = nombre.trim().replace(/\s+/g, " ");
      if (n.length < 2) e.nombre = "Escribe tu nombre completo.";
      else if (n.length > 120) e.nombre = "El nombre no puede pasar de 120 caracteres.";
    }
    if (!CORREO_RE.test(correo.trim())) e.correo = "Escribe un correo válido, por ejemplo nombre@correo.com.";
    if (registro) {
      const p = problemaPassword(password);
      if (p) e.password = p;
      if (!acepta) e.acepta_privacidad = "Debes aceptar el aviso de privacidad para crear tu cuenta.";
    } else if (!password) {
      e.password = "Escribe tu contraseña.";
    }
    return e;
  };

  const enviar = async (ev: FormEvent) => {
    ev.preventDefault();
    setGeneral(null);
    const e = validar();
    setErrores(e);
    if (Object.keys(e).length > 0) return;
    setEnviando(true);
    try {
      if (registro) await registrar({ nombre: nombre.trim(), correo: correo.trim(), password, acepta_privacidad: acepta });
      else await login(correo.trim(), password);
      navigate(destino, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrores(err.errores);
        setGeneral(Object.keys(err.errores).length === 0 || err.status !== 422 ? err.message : null);
      } else {
        setGeneral("Ocurrió un error inesperado.");
      }
    } finally {
      setEnviando(false);
    }
  };

  const pestana = (activa: boolean) =>
    `flex-1 rounded py-2 text-center font-jakarta text-[14px] font-semibold transition-all duration-200 ${
      activa ? "bg-primary-container text-on-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"
    }`;
  const entrada =
    "w-full rounded-lg bg-surface-bright py-2.5 pl-10 pr-3 font-inter text-[15px] text-on-surface placeholder:text-outline-variant " +
    "transition-all focus:outline-none focus:ring-2 focus:ring-primary-container aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-error";

  return (
    <div className="grid min-h-[calc(100dvh-4rem)] w-full grid-cols-1 lg:grid-cols-12">
      {/* Keyframes personalizados para radar y tarjetas flotantes */}
      <style>{`
        @keyframes radarSweep {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes floatSlow {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes dashFlow {
          to { stroke-dashoffset: -24; }
        }
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .anim-radar-sweep {
          animation: radarSweep 7s linear infinite;
        }
        .anim-float-1 {
          animation: floatSlow 4.5s ease-in-out infinite;
        }
        .anim-float-2 {
          animation: floatSlow 5.2s ease-in-out 1.2s infinite;
        }
        .anim-float-3 {
          animation: floatSlow 4.8s ease-in-out 2.4s infinite;
        }
        .anim-dash {
          stroke-dasharray: 6 6;
          animation: dashFlow 1.4s linear infinite;
        }
        .anim-enter {
          animation: fadeSlideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .anim-enter-delay-1 {
          animation: fadeSlideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.12s both;
        }
        .anim-enter-delay-2 {
          animation: fadeSlideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.24s both;
        }
      `}</style>

      {/* Panel de marca — Red de Tráfico Inteligente */}
      <section className="relative flex flex-col justify-between gap-8 overflow-hidden bg-primary-container p-6 text-on-primary shadow-xl lg:col-span-5 lg:p-8">
        <div
          className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 animate-pulse rounded-full bg-secondary/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-20 h-80 w-80 animate-pulse rounded-full bg-surface-variant/10 blur-3xl"
          aria-hidden="true"
        />

        {/* Barra superior */}
        <div className="anim-enter relative z-10 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-on-primary/10 ring-1 ring-on-primary/15 transition-transform duration-300 hover:scale-105">
              <Icono nombre="radar" className="text-[20px]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-jakarta text-[16px] font-bold leading-tight">Calles Seguras</span>
                <span className="rounded bg-on-primary/20 px-1.5 py-0.5 font-jakarta text-[9px] font-bold uppercase tracking-wider">
                  GPS Metropolitano
                </span>
              </div>
              <p className="font-jakarta text-[9px] font-bold uppercase tracking-[0.08em] text-on-primary/75">
                Red de tráfico inteligente
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-full bg-on-primary/10 px-3 py-1 font-jakarta text-[10px] font-bold uppercase tracking-wider ring-1 ring-on-primary/10">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
            </span>
            Telemetría activa
          </div>
        </div>

        {/* Radar central animado */}
        <div className="anim-enter-delay-1 relative z-10 my-2 flex flex-col items-center justify-center" aria-hidden="true">
          <div className="relative flex h-72 w-72 items-center justify-center sm:h-80 sm:w-80">
            {/* Órbitas */}
            <div className="absolute h-64 w-64 rounded-full border border-dashed border-on-primary/15" />
            <div className="absolute h-44 w-44 rounded-full border border-on-primary/20" />
            <div className="absolute h-24 w-24 rounded-full border border-dashed border-on-primary/15" />
            <div className="absolute h-px w-64 bg-on-primary/10" />
            <div className="absolute h-64 w-px bg-on-primary/10" />

            {/* Haz de barrido del radar */}
            <div
              className="anim-radar-sweep pointer-events-none absolute h-64 w-64 rounded-full"
              style={{
                background: "conic-gradient(from 0deg, rgba(125, 211, 252, 0.25) 0deg, transparent 70deg)",
              }}
            />

            {/* Trazos de ruta con flujo animado */}
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 320 320">
              <polyline
                points="65,245 120,200 160,160 205,160 235,130"
                fill="none"
                stroke="#7dd3fc"
                strokeOpacity="0.35"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points="65,245 120,200 160,160 205,160 235,130"
                fill="none"
                stroke="#bae6fd"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="anim-dash"
              />
            </svg>

            {/* Puntos del radar */}
            <span className="absolute h-2.5 w-2.5 rounded-full bg-white shadow" />
            <span className="absolute -translate-x-10 translate-y-10 h-2.5 w-2.5 rounded-full bg-sky-300/80 ring-4 ring-sky-300/20" />
            <span className="absolute translate-x-[45px] flex h-6 w-6 items-center justify-center">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-60" />
              <span className="relative flex h-5 w-5 items-center justify-center rounded-full border border-red-400/70 bg-red-500/25">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
              </span>
            </span>

            {/* Tarjeta superior izquierda: Sensor de incidentes */}
            <div className="anim-float-1 absolute left-0 top-3 flex items-center gap-2 rounded-lg bg-[#0f292e]/55 px-2.5 py-2 shadow-md backdrop-blur-sm ring-1 ring-on-primary/10">
              <span className="flex h-6 w-6 items-center justify-center rounded bg-sky-200/80 text-[#0b272c]">
                <Icono nombre="warning" className="text-[15px]" />
              </span>
              <div className="leading-tight">
                <p className="font-jakarta text-[8px] font-bold uppercase tracking-wider text-on-primary/70">
                  Sensor de incidentes
                </p>
                <p className="font-jakarta text-[11px] font-semibold">Av (...)</p>
              </div>
            </div>

            {/* Tarjeta derecha: Precipitaciones */}
            <div className="anim-float-2 absolute right-0 top-20 flex items-center gap-2 rounded-lg bg-[#0f292e]/55 px-2.5 py-2 shadow-md backdrop-blur-sm ring-1 ring-on-primary/10">
              <span className="flex h-6 w-6 items-center justify-center rounded bg-amber-500 text-white">
                <Icono nombre="rainy" className="text-[15px]" />
              </span>
              <div className="leading-tight">
                <p className="font-jakarta text-[8px] font-bold uppercase tracking-wider text-on-primary/70">
                  Precipitaciones
                </p>
                <p className="font-jakarta text-[11px] font-semibold">80% Humedad</p>
              </div>
            </div>

            {/* Tarjeta izquierda media: Correo */}
            <div className="anim-float-3 absolute left-3 top-[54%] flex h-7 w-7 items-center justify-center rounded-md bg-[#0f292e]/55 text-on-primary/80 shadow ring-1 ring-on-primary/10">
              <Icono nombre="alternate_email" className="text-[14px]" />
            </div>

            {/* Tarjeta inferior izquierda: Vía libre */}
            <div className="anim-float-2 absolute bottom-3 left-6 flex items-center gap-2 rounded-lg bg-[#0f292e]/55 px-2.5 py-2 shadow-md backdrop-blur-sm ring-1 ring-on-primary/10">
              <span className="flex h-6 w-6 items-center justify-center rounded bg-[#0a2328] text-on-primary">
                <Icono nombre="verified_user" className="text-[15px]" />
              </span>
              <div className="leading-tight">
                <p className="font-jakarta text-[8px] font-bold uppercase tracking-wider text-on-primary/70">
                  Vía libre
                </p>
                <p className="font-jakarta text-[11px] font-semibold">Av...</p>
              </div>
            </div>
          </div>

          {/* Píldora de estado sincronizado */}
          <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#0f292e]/40 px-3.5 py-1.5 font-jakarta text-[11px] font-semibold ring-1 ring-on-primary/10">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" />
            <span>1 Usuarios en vivo</span>
            <span className="text-on-primary/40">/</span>
            <span className="text-on-primary/80">&gt; 98% Sensor Sincronizado</span>
          </div>
        </div>

        {/* Pie informativo + Protección Civil */}
        <div className="anim-enter-delay-2 relative z-10 flex flex-col gap-3">
          <blockquote className="font-jakarta text-[18px] font-bold leading-snug lg:text-[20px]">
            “Mantente informado y también reporta incidentes para ayudar a la comunidad”
          </blockquote>
          <p className="font-inter text-[13px] leading-relaxed text-on-primary/80">
            Regístrate para formar parte de todos aquellos usuarios que reportan incidentes de tráfico, con el fin de ayudar y mantener informado a los usuarios.
          </p>

          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-on-primary/15 pt-3">
            <div className="flex items-center gap-2.5">
              <div className="flex -space-x-2" aria-hidden="true">
                {["PP", "SA", "CV"].map((siglas, idx) => (
                  <span
                    key={siglas}
                    className={`flex h-6 w-6 items-center justify-center rounded-full font-jakarta text-[9px] font-bold text-white ring-1 ring-primary-container transition-transform duration-200 hover:-translate-y-0.5 ${
                      idx === 0 ? "bg-[#355c63]" : idx === 1 ? "bg-[#22444a]" : "bg-[#0d2428]"
                    }`}
                  >
                    {siglas}
                  </span>
                ))}
              </div>
              <span className="font-inter text-[11px] text-on-primary/80">
                Verificado por autoridades &amp; Cd. Juárez
              </span>
            </div>

            <a
              href="tel:6567370430"
              className="group inline-flex items-center gap-1.5 rounded-md bg-on-primary/15 px-2.5 py-1 font-jakarta text-[11px] font-bold transition-all duration-200 hover:scale-[1.03] hover:bg-on-primary/25 active:scale-95"
              title="Llamar a Protección Civil Ciudad Juárez"
            >
              <Icono nombre="emergency" className="text-[14px] transition-transform duration-200 group-hover:rotate-12" />
              Protección Civil: 656 737 0430 · 911
            </a>
          </div>
        </div>
      </section>

      {/* Formulario */}
      <section className="relative flex flex-col items-center justify-center bg-surface-bright px-4 py-10 lg:col-span-7 lg:px-8">
        <div className="anim-enter w-full max-w-md rounded-xl bg-surface-container-lowest p-6 shadow-md">
          <div className="mb-6 text-left">
            <h1 className="font-jakarta text-[28px] font-bold leading-9 tracking-tight text-on-surface">
              {registro ? "Crea tu cuenta" : "Bienvenid@ de nuevo"}
            </h1>
            <p className="mt-1 font-inter text-[15px] text-on-surface-variant">
              {registro
                ? "Con tu cuenta puedes reportar baches y encharcamientos y darles seguimiento."
                : "Entra para reportar y dar seguimiento a tus reportes."}
            </p>
          </div>

          <div className="mb-6 flex items-center rounded-lg bg-surface-container p-1" role="tablist" aria-label="Acceso">
            <Link to="/acceso" state={ubicacion.state} role="tab" aria-selected={!registro} className={pestana(!registro)}>
              Inicia sesión
            </Link>
            <Link to="/registro" state={ubicacion.state} role="tab" aria-selected={registro} className={pestana(registro)}>
              Crear cuenta
            </Link>
          </div>

          <form className="flex flex-col gap-4" onSubmit={enviar} noValidate>
            {general && <Aviso tipo="error">{general}</Aviso>}

            {registro && (
              <Campo id="nombre" etiqueta="Nombre completo" requerido error={errores.nombre}>
                <div className="relative flex items-center">
                  <Icono nombre="person" className="pointer-events-none absolute left-3 text-[20px] text-outline" />
                  <input
                    id="nombre"
                    autoComplete="name"
                    className={entrada}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    {...aria("nombre", errores.nombre)}
                  />
                </div>
              </Campo>
            )}
            <Campo id="correo" etiqueta="Correo electrónico" requerido error={errores.correo}>
              <div className="relative flex items-center">
                <Icono nombre="mail" className="pointer-events-none absolute left-3 text-[20px] text-outline" />
                <input
                  id="correo"
                  type="email"
                  autoComplete="email"
                  className={entrada}
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  {...aria("correo", errores.correo)}
                />
              </div>
            </Campo>
            <Campo id="password" etiqueta="Contraseña" requerido error={errores.password}>
              <div className="relative flex items-center">
                <Icono nombre="lock" className="pointer-events-none absolute left-3 text-[20px] text-outline" />
                <input
                  id="password"
                  type={verPassword ? "text" : "password"}
                  autoComplete={registro ? "new-password" : "current-password"}
                  className={`${entrada} pr-12`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  {...aria("password", errores.password)}
                />
                <button
                  type="button"
                  onClick={() => setVerPassword((v) => !v)}
                  className="absolute right-2 rounded p-1 text-on-surface-variant transition-colors hover:text-on-surface"
                  aria-label={verPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  aria-pressed={verPassword}
                >
                  <Icono nombre={verPassword ? "visibility_off" : "visibility"} />
                </button>
              </div>
            </Campo>

            {registro && (
              <>
                <ul className="flex flex-col gap-1 font-inter text-[13px]" aria-label="Requisitos de la contraseña">
                  {reglas.map((r) => (
                    <li key={r.texto} className={`flex items-center gap-2 transition-colors ${r.ok ? "text-secondary" : "text-on-surface-variant"}`}>
                      <Icono nombre={r.ok ? "check_circle" : "radio_button_unchecked"} className="text-[18px]" />
                      {r.texto}
                    </li>
                  ))}
                  {password && <li className="text-on-surface-variant">Seguridad: {fuerza}</li>}
                </ul>
                <div className="flex flex-col gap-1">
                  <label className="flex items-start gap-2 font-inter text-[14px] text-on-surface">
                    <input
                      id="acepta"
                      type="checkbox"
                      checked={acepta}
                      onChange={(e) => setAcepta(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-[#7aa2ab]"
                      {...aria("acepta", errores.acepta_privacidad)}
                    />
                    <span>
                      Acepto el{" "}
                      <Link to="/privacidad" target="_blank" className="text-secondary underline">
                        aviso de privacidad
                      </Link>
                      .
                    </span>
                  </label>
                  {errores.acepta_privacidad && (
                    <p id="acepta-error" role="alert" className="font-inter text-[13px] text-error">
                      {errores.acepta_privacidad}
                    </p>
                  )}
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={enviando}
              className="group flex w-full items-center justify-center gap-2 rounded-lg bg-primary-container px-4 py-3 font-jakarta text-[14px] font-semibold text-on-primary shadow-md transition-all hover:bg-inverse-surface hover:shadow-lg active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {enviando ? "Enviando…" : registro ? "Crear cuenta" : "Iniciar sesión"}
              {!enviando && (
                <Icono nombre="arrow_forward" className="text-[18px] transition-transform duration-200 group-hover:translate-x-1" />
              )}
            </button>
          </form>
        </div>
        <p className="anim-enter-delay-1 mt-4 flex items-center gap-1.5 font-inter text-[12px] text-on-surface-variant">
          <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
          Tu sesión se cierra sola tras 30 minutos de inactividad
        </p>
      </section>
    </div>
  );
}