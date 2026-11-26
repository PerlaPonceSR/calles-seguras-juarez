import { useState } from "react";
import { ApiError, api } from "../api/client";
import type { Pagina } from "../api/types";
import { Aviso, Campo, ErrorBox, Modal, Pagination, Spinner, Vacio, aria, btnPeligro, btnPrimario, btnSecundario, inputCls, tarjeta } from "../components/ui";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

interface Sector {
  id: number;
  nombre: string;
  activo: boolean;
}
interface Colonia {
  id: number;
  nombre: string;
  sector_id: number;
  sector: string;
  activo: boolean;
  total_reportes: number;
  reportes_activos: number;
}

export default function AdminColonias() {
  useDocumentTitle("Colonias y sectores");
  const [q, setQ] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);
  const [msg, setMsg] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);

  const sectores = useFetch((signal) => api<Sector[]>("/admin/sectores", { signal }), []);
  const colonias = useFetch((signal) => api<Pagina<Colonia>>("/admin/colonias", { params: { q: busqueda, pagina }, signal }), [busqueda, pagina]);

  const [nuevoSector, setNuevoSector] = useState("");
  const [errSector, setErrSector] = useState<string | undefined>();
  const [nombre, setNombre] = useState("");
  const [sectorId, setSectorId] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [editando, setEditando] = useState<Colonia | null>(null);
  const [enNombre, setEnNombre] = useState("");
  const [enSector, setEnSector] = useState("");
  const [errEdicion, setErrEdicion] = useState<string | undefined>();

  const avisar = (tipo: "exito" | "error", texto: string) => setMsg({ tipo, texto });
  const texto = (e: unknown) => (e instanceof ApiError ? e.message : "Ocurrió un error inesperado.");

  const crearSector = async () => {
    setErrSector(undefined);
    if (!nuevoSector.trim()) return setErrSector("Escribe el nombre del sector.");
    try {
      await api("/admin/sectores", { method: "POST", body: { nombre: nuevoSector } });
      setNuevoSector("");
      avisar("exito", "Sector creado.");
      sectores.recargar();
    } catch (e) {
      setErrSector(e instanceof ApiError ? (e.errores.nombre ?? e.message) : texto(e));
    }
  };

  const alternarSector = async (s: Sector) => {
    try {
      await api(`/admin/sectores/${s.id}`, { method: "PUT", body: { nombre: s.nombre, activo: !s.activo } });
      sectores.recargar();
      colonias.recargar();
    } catch (e) {
      avisar("error", texto(e));
    }
  };

  const crearColonia = async () => {
    const e: Record<string, string> = {};
    if (!nombre.trim()) e.nombre = "Escribe el nombre de la colonia.";
    if (!sectorId) e.sector_id = "Elige un sector.";
    setErrores(e);
    if (Object.keys(e).length) return;
    try {
      await api("/admin/colonias", { method: "POST", body: { nombre, sector_id: Number(sectorId) } });
      setNombre("");
      avisar("exito", "Colonia creada.");
      colonias.recargar();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errores).length) setErrores(err.errores);
      else avisar("error", texto(err));
    }
  };

  const guardarEdicion = async () => {
    if (!editando) return;
    setErrEdicion(undefined);
    try {
      await api(`/admin/colonias/${editando.id}`, { method: "PUT", body: { nombre: enNombre, sector_id: Number(enSector) } });
      setEditando(null);
      avisar("exito", "Colonia actualizada.");
      colonias.recargar();
    } catch (e) {
      setErrEdicion(e instanceof ApiError ? (e.errores.nombre ?? e.errores.sector_id ?? e.message) : texto(e));
    }
  };

  const alternarColonia = async (c: Colonia) => {
    try {
      await api(`/admin/colonias/${c.id}`, { method: "PUT", body: { activo: !c.activo } });
      avisar("exito", c.activo ? "Colonia desactivada." : "Colonia reactivada.");
      colonias.recargar();
    } catch (e) {
      avisar("error", texto(e));
    }
  };

  const eliminar = async (c: Colonia) => {
    try {
      await api(`/admin/colonias/${c.id}`, { method: "DELETE" });
      avisar("exito", "Colonia eliminada.");
      colonias.recargar();
    } catch (e) {
      avisar("error", texto(e));
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-headline-lg font-headline-lg">Colonias y sectores</h1>
        <p className="mt-1 text-on-surface-variant">Primero crea un sector y después sus colonias; aparecen en los formularios y filtros.</p>
      </header>
      {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}

      <section className={tarjeta} aria-labelledby="sec-sectores">
        <h2 id="sec-sectores" className="mb-3 text-headline-sm font-headline-sm">
          Sectores
        </h2>
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void crearSector();
          }}
        >
          <div className="flex-1">
            <Campo id="nuevo-sector" etiqueta="Nuevo sector" error={errSector}>
              <input id="nuevo-sector" className={inputCls} maxLength={100} value={nuevoSector} onChange={(e) => setNuevoSector(e.target.value)} {...aria("nuevo-sector", errSector)} />
            </Campo>
          </div>
          <button type="submit" className={btnPrimario}>
            Crear sector
          </button>
        </form>
        {sectores.cargando && <Spinner />}
        {sectores.error && <ErrorBox mensaje={sectores.error} onReintentar={sectores.recargar} />}
        {sectores.data && (
          <ul className="mt-4 flex flex-wrap gap-2">
            {sectores.data.length === 0 && <li className="text-on-surface-variant">Todavía no hay sectores.</li>}
            {sectores.data.map((s) => (
              <li key={s.id} className="flex items-center gap-2 rounded-full border border-outline-variant px-3 py-1">
                <span className={s.activo ? "" : "line-through opacity-70"}>{s.nombre}</span>
                <button type="button" className="text-body-sm underline" onClick={() => void alternarSector(s)}>
                  {s.activo ? "Desactivar" : "Reactivar"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={tarjeta} aria-labelledby="sec-colonias">
        <h2 id="sec-colonias" className="mb-3 text-headline-sm font-headline-sm">
          Colonias
        </h2>
        <form
          className="grid gap-3 sm:grid-cols-3 sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void crearColonia();
          }}
        >
          <Campo id="col-nombre" etiqueta="Nombre de la colonia" error={errores.nombre}>
            <input id="col-nombre" className={inputCls} maxLength={150} value={nombre} onChange={(e) => setNombre(e.target.value)} {...aria("col-nombre", errores.nombre)} />
          </Campo>
          <Campo id="col-sector" etiqueta="Sector" error={errores.sector_id}>
            <select id="col-sector" className={inputCls} value={sectorId} onChange={(e) => setSectorId(e.target.value)} {...aria("col-sector", errores.sector_id)}>
              <option value="">Elige un sector…</option>
              {sectores.data?.filter((s) => s.activo).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </Campo>
          <button type="submit" className={btnPrimario}>
            Crear colonia
          </button>
        </form>

        <form
          className="mt-6 flex gap-2"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setPagina(1);
            setBusqueda(q.trim());
          }}
        >
          <label htmlFor="col-buscar" className="sr-only">
            Buscar colonia por nombre
          </label>
          <input id="col-buscar" type="search" placeholder="Buscar colonia por nombre" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="submit" className={btnSecundario}>
            Buscar
          </button>
        </form>

        {colonias.cargando && <Spinner texto="Cargando colonias…" />}
        {colonias.error && <ErrorBox mensaje={colonias.error} onReintentar={colonias.recargar} />}
        {colonias.data &&
          (colonias.data.items.length === 0 ? (
            <div className="mt-4">
              <Vacio icono="location_city" titulo="No hay colonias">
                <p>Crea la primera con el formulario de arriba.</p>
              </Vacio>
            </div>
          ) : (
            <>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-body-md">
                  <caption className="sr-only">Catálogo de colonias</caption>
                  <thead className="text-on-surface-variant">
                    <tr>
                      <th scope="col" className="px-2 py-2">Colonia</th>
                      <th scope="col" className="px-2 py-2">Sector</th>
                      <th scope="col" className="px-2 py-2">Reportes (activos / total)</th>
                      <th scope="col" className="px-2 py-2">Estado</th>
                      <th scope="col" className="px-2 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {colonias.data.items.map((c) => (
                      <tr key={c.id}>
                        <td className="px-2 py-2">{c.nombre}</td>
                        <td className="px-2 py-2">{c.sector}</td>
                        <td className="px-2 py-2">
                          {c.reportes_activos} / {c.total_reportes}
                        </td>
                        <td className="px-2 py-2">{c.activo ? "Activa" : "Desactivada"}</td>
                        <td className="px-2 py-2">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className={btnSecundario}
                              onClick={() => {
                                setEditando(c);
                                setEnNombre(c.nombre);
                                setEnSector(String(c.sector_id));
                                setErrEdicion(undefined);
                              }}
                            >
                              Editar
                            </button>
                            <button type="button" className={btnSecundario} onClick={() => void alternarColonia(c)}>
                              {c.activo ? "Desactivar" : "Reactivar"}
                            </button>
                            <button type="button" className={btnPeligro} onClick={() => void eliminar(c)}>
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination pagina={colonias.data.pagina} total={colonias.data.total} tam={colonias.data.tam} onCambiar={setPagina} />
            </>
          ))}
      </section>

      {editando && (
        <Modal titulo="Editar colonia" onCerrar={() => setEditando(null)}>
          <div className="flex flex-col gap-4">
            {errEdicion && <Aviso tipo="error">{errEdicion}</Aviso>}
            <Campo id="ed-nombre" etiqueta="Nombre">
              <input id="ed-nombre" className={inputCls} value={enNombre} onChange={(e) => setEnNombre(e.target.value)} />
            </Campo>
            <Campo id="ed-sector" etiqueta="Sector">
              <select id="ed-sector" className={inputCls} value={enSector} onChange={(e) => setEnSector(e.target.value)}>
                {sectores.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </Campo>
            <div className="flex justify-end gap-2">
              <button type="button" className={btnSecundario} onClick={() => setEditando(null)}>
                Cancelar
              </button>
              <button type="button" className={btnPrimario} onClick={() => void guardarEdicion()}>
                Guardar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
