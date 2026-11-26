import { useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, api } from "../api/client";
import type { Pagina, Reporte } from "../api/types";
import { Radios } from "../components/Formulario";
import { Aviso, Campo, ErrorBox, Icono, Insignia, Modal, Pagination, Spinner, Vacio, aria, btnPeligro, btnPrimario, btnSecundario, inputCls } from "../components/ui";
import { CARRILES, NIVELES_AGUA, PROFUNDIDADES, TAMANOS, fecha } from "../lib/format";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

const opciones = (m: Record<string, string>) => Object.entries(m).map(([valor, etiqueta]) => ({ valor, etiqueta }));

// HU-02.5: solo se corrige o elimina mientras no se revisa
const editable = (r: Reporte) =>
  r.categoria === "bache" ? r.estado === "Recibido" : r.estado === "Activo" && r.confirmaciones === 0 && r.desmentidos === 0;

function EditarModal({ r, onCerrar, onGuardado }: { r: Reporte; onCerrar: () => void; onGuardado: () => void }) {
  const esBache = r.categoria === "bache";
  const alcantarilla = r.tipo_dano === "alcantarilla";
  const [calle, setCalle] = useState(r.calle);
  const [descripcion, setDescripcion] = useState(r.descripcion ?? "");
  const [tamano, setTamano] = useState(r.tamano ?? "");
  const [profundidad, setProfundidad] = useState(r.profundidad ?? "");
  const [carril, setCarril] = useState(r.carril ?? "");
  const [senalizado, setSenalizado] = useState(r.senalizado === null ? "" : r.senalizado ? "si" : "no");
  const [nivel, setNivel] = useState(r.nivel_agua ?? "");
  const [riesgo, setRiesgo] = useState(r.riesgo_personas === null ? "" : r.riesgo_personas ? "si" : "no");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const guardar = async () => {
    const e: Record<string, string> = {};
    if (!calle.trim()) e.calle = "Indica la calle o una referencia.";
    if (descripcion.length > 500) e.descripcion = "Máximo 500 caracteres.";
    if (!esBache && nivel === "intransitable" && !riesgo) e.riesgo_personas = "Este dato es obligatorio.";
    setErrores(e);
    if (Object.keys(e).length) return;
    const body: Record<string, unknown> = { calle: calle.trim(), descripcion: descripcion.trim() };
    if (esBache && !alcantarilla) Object.assign(body, { tamano: tamano || null, profundidad: profundidad || null, carril: carril || null });
    if (esBache && alcantarilla && senalizado) body.senalizado = senalizado === "si";
    if (!esBache) Object.assign(body, { nivel_agua: nivel, riesgo_personas: nivel === "intransitable" ? riesgo === "si" : null });
    setEnviando(true);
    try {
      await api(`/reportes/${r.folio}`, { method: "PUT", body });
      onGuardado();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrores(err.errores);
        setGeneral(Object.keys(err.errores).length ? null : err.message);
      }
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal titulo={`Editar ${r.folio}`} onCerrar={onCerrar}>
      <div className="flex flex-col gap-4">
        {general && <Aviso tipo="error">{general}</Aviso>}
        <Campo id="e-calle" etiqueta="Calle o referencia" requerido error={errores.calle}>
          <input id="e-calle" className={inputCls} value={calle} maxLength={200} onChange={(e) => setCalle(e.target.value)} {...aria("e-calle", errores.calle)} />
        </Campo>
        {esBache && !alcantarilla && (
          <>
            <Radios legend="Tamaño" nombre="e-tamano" opciones={opciones(TAMANOS)} valor={tamano} onCambiar={setTamano} />
            <Radios legend="Profundidad" nombre="e-prof" opciones={opciones(PROFUNDIDADES)} valor={profundidad} onCambiar={setProfundidad} />
            <Radios legend="Carril afectado" nombre="e-carril" opciones={opciones(CARRILES)} valor={carril} onCambiar={setCarril} />
          </>
        )}
        {esBache && alcantarilla && (
          <Radios
            legend="¿Está señalizado?"
            nombre="e-senal"
            opciones={[
              { valor: "si", etiqueta: "Sí" },
              { valor: "no", etiqueta: "No" },
            ]}
            valor={senalizado}
            onCambiar={setSenalizado}
          />
        )}
        {!esBache && (
          <>
            <Radios legend="Nivel del agua" nombre="e-nivel" opciones={opciones(NIVELES_AGUA)} valor={nivel} onCambiar={setNivel} />
            {nivel === "intransitable" && (
              <Radios
                legend="¿Hay vehículos varados o personas en riesgo?"
                nombre="e-riesgo"
                opciones={[
                  { valor: "si", etiqueta: "Sí" },
                  { valor: "no", etiqueta: "No" },
                ]}
                valor={riesgo}
                onCambiar={setRiesgo}
                error={errores.riesgo_personas}
              />
            )}
          </>
        )}
        <Campo id="e-desc" etiqueta="Descripción" error={errores.descripcion} ayuda={`${descripcion.length} / 500 caracteres`}>
          <textarea id="e-desc" rows={3} className={inputCls} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} {...aria("e-desc", errores.descripcion)} />
        </Campo>
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecundario} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="button" className={btnPrimario} disabled={enviando} onClick={() => void guardar()}>
            {enviando ? "Guardando…" : "Guardar cambios"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default function MisReportes() {
  useDocumentTitle("Mis reportes");
  const [pagina, setPagina] = useState(1);
  const { data, cargando, error, recargar } = useFetch((signal) => api<Pagina<Reporte>>("/mis-reportes", { params: { pagina }, signal }), [pagina]);
  const [editando, setEditando] = useState<Reporte | null>(null);
  const [eliminando, setEliminando] = useState<Reporte | null>(null);
  const [msg, setMsg] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const eliminar = async () => {
    if (!eliminando) return;
    setOcupado(true);
    try {
      await api(`/reportes/${eliminando.folio}`, { method: "DELETE" });
      setMsg({ tipo: "exito", texto: `Eliminaste el reporte ${eliminando.folio}.` });
      setEliminando(null);
      recargar();
    } catch (e) {
      setMsg({ tipo: "error", texto: e instanceof ApiError ? e.message : "No se pudo eliminar." });
      setEliminando(null);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-headline-lg font-headline-lg">Mis reportes</h1>
          <p className="mt-1 text-on-surface-variant">Puedes corregir o eliminar un reporte mientras no se revise.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/reportar/bache" className={btnPrimario}>
            <Icono nombre="add" /> Bache
          </Link>
          <Link to="/reportar/encharcamiento" className={btnSecundario}>
            <Icono nombre="add" /> Encharcamiento
          </Link>
        </div>
      </header>

      {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
      {cargando && <Spinner texto="Cargando tus reportes…" />}
      {error && <ErrorBox mensaje={error} onReintentar={recargar} />}

      {data &&
        (data.items.length === 0 ? (
          <Vacio icono="edit_road" titulo="Todavía no tienes reportes">
            <p>
              Cuando encuentres un bache o un encharcamiento, <Link to="/reportar/bache" className="underline">crea tu primer reporte</Link>.
            </p>
          </Vacio>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-outline-variant">
              <table className="w-full min-w-[640px] text-left text-body-md">
                <caption className="sr-only">Lista de mis reportes</caption>
                <thead className="bg-surface-container text-on-surface-variant">
                  <tr>
                    <th scope="col" className="px-4 py-3">Folio</th>
                    <th scope="col" className="px-4 py-3">Tipo</th>
                    <th scope="col" className="px-4 py-3">Colonia</th>
                    <th scope="col" className="px-4 py-3">Fecha</th>
                    <th scope="col" className="px-4 py-3">Estado</th>
                    <th scope="col" className="px-4 py-3">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {data.items.map((r) => (
                    <tr key={r.folio}>
                      <td className="px-4 py-3 font-semibold">
                        <Link to={`/reporte/${r.folio}`} className="underline">
                          {r.folio}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{r.categoria === "bache" ? (r.tipo_dano_nombre ?? "Bache") : "Encharcamiento"}</td>
                      <td className="px-4 py-3">{r.colonia ?? "—"}</td>
                      <td className="px-4 py-3">{fecha(r.creado_en)}</td>
                      <td className="px-4 py-3">
                        <Insignia estado={r.estado} />
                        {r.estado === "Rechazado" && r.motivo_rechazo && <p className="mt-1 text-body-sm text-on-surface-variant">Motivo: {r.motivo_rechazo}</p>}
                      </td>
                      <td className="px-4 py-3">
                        {editable(r) ? (
                          <div className="flex flex-wrap gap-2">
                            <button type="button" className={btnSecundario} onClick={() => setEditando(r)}>
                              Editar
                            </button>
                            <button type="button" className={btnPeligro} onClick={() => setEliminando(r)}>
                              Eliminar
                            </button>
                          </div>
                        ) : (
                          <span className="text-body-sm text-on-surface-variant">Ya no editable</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination pagina={data.pagina} total={data.total} tam={data.tam} onCambiar={setPagina} />
          </>
        ))}

      {editando && (
        <EditarModal
          r={editando}
          onCerrar={() => setEditando(null)}
          onGuardado={() => {
            setEditando(null);
            setMsg({ tipo: "exito", texto: "Cambios guardados." });
            recargar();
          }}
        />
      )}
      {eliminando && (
        <Modal titulo="Eliminar reporte" onCerrar={() => setEliminando(null)}>
          <p>
            ¿Seguro que quieres eliminar <strong>{eliminando.folio}</strong>? Esta acción no se puede deshacer.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className={btnSecundario} onClick={() => setEliminando(null)}>
              Cancelar
            </button>
            <button type="button" className={btnPeligro} disabled={ocupado} onClick={() => void eliminar()}>
              Sí, eliminar
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
