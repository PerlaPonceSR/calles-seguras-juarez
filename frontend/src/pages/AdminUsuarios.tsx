import { useState } from "react";
import { ApiError, api } from "../api/client";
import type { Pagina, Rol, Usuario } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { Aviso, Campo, ErrorBox, Pagination, Spinner, Vacio, aria, btnPrimario, btnSecundario, inputCls, tarjeta } from "../components/ui";
import { ROLES, fecha } from "../lib/format";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

const CORREO_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function AdminUsuarios() {
  useDocumentTitle("Usuarios y roles");
  const { user: yo } = useAuth();
  const [q, setQ] = useState("");
  const [rol, setRol] = useState("");
  const [filtro, setFiltro] = useState({ q: "", rol: "" });
  const [pagina, setPagina] = useState(1);
  const [msg, setMsg] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);
  const lista = useFetch((signal) => api<Pagina<Usuario>>("/admin/usuarios", { params: { q: filtro.q, rol: filtro.rol, pagina }, signal }), [filtro.q, filtro.rol, pagina]);

  const [cambios, setCambios] = useState<Record<number, Rol>>({});
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [rolNuevo, setRolNuevo] = useState<Rol>("moderador");
  const [errores, setErrores] = useState<Record<string, string>>({});

  const actualizar = async (u: Usuario, cuerpo: { rol?: Rol; activo?: boolean }, texto: string) => {
    try {
      await api(`/admin/usuarios/${u.id}`, { method: "PUT", body: cuerpo });
      setMsg({ tipo: "exito", texto });
      setCambios((c) => {
        const n = { ...c };
        delete n[u.id];
        return n;
      });
      lista.recargar();
    } catch (e) {
      setMsg({ tipo: "error", texto: e instanceof ApiError ? e.message : "Ocurrió un error inesperado." });
    }
  };

  const crear = async () => {
    const e: Record<string, string> = {};
    if (nombre.trim().length < 2) e.nombre = "Escribe el nombre completo.";
    if (!CORREO_RE.test(correo.trim())) e.correo = "Escribe un correo válido.";
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) e.password = "Mínimo 8 caracteres, con letras y números.";
    setErrores(e);
    if (Object.keys(e).length) return;
    try {
      await api("/admin/usuarios", { method: "POST", body: { nombre, correo, password, rol: rolNuevo } });
      setMsg({ tipo: "exito", texto: `Cuenta creada para ${correo.trim()}.` });
      setNombre("");
      setCorreo("");
      setPassword("");
      lista.recargar();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errores).length) setErrores(err.errores);
      else setMsg({ tipo: "error", texto: err instanceof ApiError ? err.message : "Ocurrió un error inesperado." });
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-headline-lg font-headline-lg">Usuarios y roles</h1>
        <p className="mt-1 text-on-surface-variant">Las contraseñas nunca se muestran; cada persona tiene un solo rol.</p>
      </header>
      {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}

      <section className={tarjeta} aria-labelledby="crear-usuario">
        <h2 id="crear-usuario" className="mb-3 text-headline-sm font-headline-sm">
          Crear cuenta con rol
        </h2>
        <form
          className="grid gap-3 sm:grid-cols-2"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void crear();
          }}
        >
          <Campo id="u-nombre" etiqueta="Nombre completo" requerido error={errores.nombre}>
            <input id="u-nombre" className={inputCls} value={nombre} onChange={(e) => setNombre(e.target.value)} {...aria("u-nombre", errores.nombre)} />
          </Campo>
          <Campo id="u-correo" etiqueta="Correo" requerido error={errores.correo}>
            <input id="u-correo" type="email" className={inputCls} value={correo} onChange={(e) => setCorreo(e.target.value)} {...aria("u-correo", errores.correo)} />
          </Campo>
          <Campo id="u-pass" etiqueta="Contraseña inicial" requerido error={errores.password}>
            <input id="u-pass" type="password" autoComplete="new-password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} {...aria("u-pass", errores.password)} />
          </Campo>
          <Campo id="u-rol" etiqueta="Rol" requerido>
            <select id="u-rol" className={inputCls} value={rolNuevo} onChange={(e) => setRolNuevo(e.target.value as Rol)}>
              {Object.entries(ROLES).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </Campo>
          <div className="sm:col-span-2">
            <button type="submit" className={btnPrimario}>
              Crear cuenta
            </button>
          </div>
        </form>
      </section>

      <section className={tarjeta} aria-labelledby="lista-usuarios">
        <h2 id="lista-usuarios" className="mb-3 text-headline-sm font-headline-sm">
          Cuentas
        </h2>
        <form
          className="grid gap-3 sm:grid-cols-3 sm:items-end"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setPagina(1);
            setFiltro({ q: q.trim(), rol });
          }}
        >
          <Campo id="uf-q" etiqueta="Buscar por nombre o correo">
            <input id="uf-q" type="search" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} />
          </Campo>
          <Campo id="uf-rol" etiqueta="Rol">
            <select id="uf-rol" className={inputCls} value={rol} onChange={(e) => setRol(e.target.value)}>
              <option value="">Todos</option>
              {Object.entries(ROLES).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </Campo>
          <button type="submit" className={btnSecundario}>
            Buscar
          </button>
        </form>

        {lista.cargando && <Spinner texto="Cargando usuarios…" />}
        {lista.error && <ErrorBox mensaje={lista.error} onReintentar={lista.recargar} />}
        {lista.data &&
          (lista.data.items.length === 0 ? (
            <div className="mt-4">
              <Vacio titulo="No hay usuarios con esos filtros" />
            </div>
          ) : (
            <>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-body-md">
                  <caption className="sr-only">Cuentas de usuario</caption>
                  <thead className="text-on-surface-variant">
                    <tr>
                      <th scope="col" className="px-2 py-2">Nombre</th>
                      <th scope="col" className="px-2 py-2">Correo</th>
                      <th scope="col" className="px-2 py-2">Alta</th>
                      <th scope="col" className="px-2 py-2">Rol</th>
                      <th scope="col" className="px-2 py-2">Estado</th>
                      <th scope="col" className="px-2 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {lista.data.items.map((u) => {
                      const elegido = cambios[u.id] ?? u.rol;
                      return (
                        <tr key={u.id}>
                          <td className="px-2 py-2">
                            {u.nombre}
                            {yo?.id === u.id && <span className="ml-1 text-body-sm text-on-surface-variant">(tú)</span>}
                          </td>
                          <td className="px-2 py-2">{u.correo}</td>
                          <td className="px-2 py-2">{fecha(u.creado_en)}</td>
                          <td className="px-2 py-2">
                            <label className="sr-only" htmlFor={`rol-${u.id}`}>
                              Rol de {u.nombre}
                            </label>
                            <select id={`rol-${u.id}`} className={inputCls} value={elegido} onChange={(e) => setCambios((c) => ({ ...c, [u.id]: e.target.value as Rol }))}>
                              {Object.entries(ROLES).map(([v, t]) => (
                                <option key={v} value={v}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-2 py-2">{u.activo ? "Activa" : "Suspendida"}</td>
                          <td className="px-2 py-2">
                            <div className="flex flex-wrap gap-2">
                              <button type="button" className={btnPrimario} disabled={elegido === u.rol} onClick={() => void actualizar(u, { rol: elegido }, `Rol de ${u.nombre} actualizado.`)}>
                                Guardar rol
                              </button>
                              <button
                                type="button"
                                className={btnSecundario}
                                onClick={() => void actualizar(u, { activo: !u.activo }, u.activo ? `Cuenta de ${u.nombre} suspendida.` : `Cuenta de ${u.nombre} reactivada.`)}
                              >
                                {u.activo ? "Suspender" : "Reactivar"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination pagina={lista.data.pagina} total={lista.data.total} tam={lista.data.tam} onCambiar={setPagina} />
            </>
          ))}
      </section>
    </div>
  );
}
