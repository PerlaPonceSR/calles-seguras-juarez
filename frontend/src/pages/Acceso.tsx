import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Aviso, Campo, Icono, aria, btnPrimario, inputCls } from "../components/ui";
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
  const cumplidas = reglas.filter((r) => r.ok).length + (/[A-Z]/.test(password) && /[^A-Za-z0-9]/.test(password) ? 1 : 0);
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
    `flex-1 rounded-lg py-2 text-center font-label-md text-label-md transition ${activa ? "bg-primary-container text-on-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"}`;

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-6 flex rounded-xl bg-surface-container-low p-1" role="tablist" aria-label="Acceso">
        <Link to="/acceso" state={ubicacion.state} role="tab" aria-selected={!registro} className={pestana(!registro)}>
          Iniciar sesión
        </Link>
        <Link to="/registro" state={ubicacion.state} role="tab" aria-selected={registro} className={pestana(registro)}>
          Crear cuenta
        </Link>
      </div>

      <h1 className="text-headline-lg font-headline-lg">{registro ? "Crea tu cuenta" : "Bienvenido de nuevo"}</h1>
      <p className="mt-1 text-on-surface-variant">
        {registro ? "Con tu cuenta puedes reportar baches y encharcamientos y darles seguimiento." : "Entra para reportar y dar seguimiento a tus reportes."}
      </p>

      <form className="mt-6 flex flex-col gap-4" onSubmit={enviar} noValidate>
        {general && <Aviso tipo="error">{general}</Aviso>}

        {registro && (
          <Campo id="nombre" etiqueta="Nombre completo" requerido error={errores.nombre}>
            <input id="nombre" autoComplete="name" className={inputCls} value={nombre} onChange={(e) => setNombre(e.target.value)} {...aria("nombre", errores.nombre)} />
          </Campo>
        )}
        <Campo id="correo" etiqueta="Correo electrónico" requerido error={errores.correo}>
          <input id="correo" type="email" autoComplete="email" className={inputCls} value={correo} onChange={(e) => setCorreo(e.target.value)} {...aria("correo", errores.correo)} />
        </Campo>
        <Campo id="password" etiqueta="Contraseña" requerido error={errores.password}>
          <div className="relative">
            <input
              id="password"
              type={verPassword ? "text" : "password"}
              autoComplete={registro ? "new-password" : "current-password"}
              className={`${inputCls} pr-12`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              {...aria("password", errores.password)}
            />
            <button
              type="button"
              onClick={() => setVerPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-on-surface-variant hover:text-on-surface"
              aria-label={verPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              aria-pressed={verPassword}
            >
              <Icono nombre={verPassword ? "visibility_off" : "visibility"} />
            </button>
          </div>
        </Campo>

        {registro && (
          <>
            <ul className="flex flex-col gap-1 text-body-sm" aria-label="Requisitos de la contraseña">
              {reglas.map((r) => (
                <li key={r.texto} className={`flex items-center gap-2 ${r.ok ? "text-secondary" : "text-on-surface-variant"}`}>
                  <Icono nombre={r.ok ? "check_circle" : "radio_button_unchecked"} className="text-[18px]" />
                  {r.texto}
                </li>
              ))}
              {password && <li className="text-on-surface-variant">Seguridad: {fuerza}</li>}
            </ul>
            <div className="flex flex-col gap-1">
              <label className="flex items-start gap-2 text-body-md">
                <input
                  id="acepta"
                  type="checkbox"
                  checked={acepta}
                  onChange={(e) => setAcepta(e.target.checked)}
                  className="mt-1 h-4 w-4"
                  {...aria("acepta", errores.acepta_privacidad)}
                />
                <span>
                  Acepto el{" "}
                  <Link to="/privacidad" target="_blank" className="underline">
                    aviso de privacidad
                  </Link>
                  .
                </span>
              </label>
              {errores.acepta_privacidad && (
                <p id="acepta-error" role="alert" className="text-body-sm text-error">
                  {errores.acepta_privacidad}
                </p>
              )}
            </div>
          </>
        )}

        <button type="submit" className={btnPrimario} disabled={enviando}>
          {enviando ? "Enviando…" : registro ? "Crear cuenta" : "Iniciar sesión"}
        </button>
      </form>
    </div>
  );
}
