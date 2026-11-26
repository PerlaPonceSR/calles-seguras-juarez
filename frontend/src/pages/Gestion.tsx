import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError, api } from "../api/client";
import type { Catalogos, Detalle } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { PageHeader, Aviso, Campo, ErrorBox, Insignia, Spinner, aria, btnPrimario, btnSecundario, inputCls, tarjeta } from "../components/ui";
import { fecha } from "../lib/format";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

const hoyISO = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Ciudad_Juarez" });

export default function Gestion() {
  const { folio = "" } = useParams();
  useDocumentTitle(`Gestionar ${folio}`);
  const { user } = useAuth();
  const navigate = useNavigate();
  const rep = useFetch((signal) => api<Detalle>(`/reportes/${folio}`, { signal }), [folio]);
  const cat = useFetch((signal) => api<Catalogos>("/catalogos", { signal }), []);
  const cuadrillas = useFetch(
    async (signal) => (user?.rol === "moderador" || user?.rol === "coordinador" ? api<{ id: number; nombre: string }[]>("/cuadrillas", { signal }) : []),
    [user?.rol],
  );

  const [nuevo, setNuevo] = useState("");
  const [comentario, setComentario] = useState("");
  const [motivo, setMotivo] = useState("");
  const [explicacion, setExplicacion] = useState("");
  const [fechaRep, setFechaRep] = useState(hoyISO());
  const [cuadrilla, setCuadrilla] = useState("");
  const [fechaProg, setFechaProg] = useState(hoyISO());
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (rep.cargando) return <Spinner texto="Cargando el reporte…" />;
  if (rep.error || !rep.data) return <ErrorBox mensaje={rep.error ?? "No encontramos el reporte."} onReintentar={rep.recargar} />;
  const r = rep.data;
  const permitidas = r.transiciones_permitidas;
  const motivoElegido = cat.data?.motivos_rechazo.find((m) => String(m.id) === motivo);

  const enviar = async () => {
    const e: Record<string, string> = {};
    if (!nuevo) e.estado_nuevo = "Elige el nuevo estado.";
    if (nuevo === "Rechazado") {
      if (!motivo) e.motivo_rechazo_id = "Elige un motivo de rechazo.";
      if (motivoElegido?.requiere_explicacion && explicacion.trim().length < 30) e.explicacion = "Escribe una explicación de al menos 30 caracteres.";
    }
    if (nuevo === "Reparado") {
      if (!fechaRep) e.fecha_reparacion = "Indica la fecha de reparación.";
      else if (fechaRep > hoyISO()) e.fecha_reparacion = "La fecha de reparación no puede ser futura.";
    }
    if (nuevo === "Programado") {
      if (!cuadrilla) e.cuadrilla_id = "Elige una cuadrilla.";
      if (!fechaProg) e.fecha_programada = "Indica la fecha programada.";
    }
    setErrores(e);
    if (Object.keys(e).length) return;
    setEnviando(true);
    setGeneral(null);
    try {
      await api(`/reportes/${folio}/estado`, {
        method: "POST",
        body: {
          estado_nuevo: nuevo,
          comentario: comentario.trim() || null,
          motivo_rechazo_id: nuevo === "Rechazado" ? Number(motivo) : null,
          explicacion: nuevo === "Rechazado" ? explicacion.trim() || null : null,
          fecha_reparacion: nuevo === "Reparado" ? fechaRep : null,
          cuadrilla_id: nuevo === "Programado" ? Number(cuadrilla) : null,
          fecha_programada: nuevo === "Programado" ? fechaProg : null,
        },
      });
      navigate(`/reporte/${folio}`);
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
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        etiqueta="Mesa operativa"
        titulo="Registrar avance"
        descripcion={
          <>
            <Link to={`/reporte/${r.folio}`} className="underline transition-colors hover:text-secondary">
              {r.folio}
            </Link>{" "}
            / Gestionar estado
          </>
        }
      />

      <section className={tarjeta}>
        <p className="text-body-lg">{r.calle}</p>
        <p className="text-on-surface-variant">{r.colonia ?? "Colonia no indicada"} · reportado el {fecha(r.creado_en)}</p>
        <p className="mt-2 flex items-center gap-2">
          Estado actual: <Insignia estado={r.estado} />
        </p>
      </section>

      {permitidas.length === 0 ? (
        <Aviso tipo="info">Este reporte está en un estado final o tu rol no puede cambiarlo.</Aviso>
      ) : (
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(ev) => {
            ev.preventDefault();
            void enviar();
          }}
        >
          {general && <Aviso tipo="error">{general}</Aviso>}
          <Campo id="g-estado" etiqueta="Nuevo estado" requerido error={errores.estado_nuevo}>
            <select id="g-estado" className={inputCls} value={nuevo} onChange={(e) => setNuevo(e.target.value)} {...aria("g-estado", errores.estado_nuevo)}>
              <option value="">Elige un estado…</option>
              {permitidas.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Campo>

          {nuevo === "Rechazado" && (
            <>
              <Campo id="g-motivo" etiqueta="Motivo del rechazo" requerido error={errores.motivo_rechazo_id}>
                <select id="g-motivo" className={inputCls} value={motivo} onChange={(e) => setMotivo(e.target.value)} {...aria("g-motivo", errores.motivo_rechazo_id)}>
                  <option value="">Elige un motivo…</option>
                  {cat.data?.motivos_rechazo.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              {motivoElegido?.requiere_explicacion && (
                <Campo id="g-expl" etiqueta="Explicación" requerido error={errores.explicacion} ayuda={`${explicacion.trim().length} / 30 mínimo`}>
                  <textarea id="g-expl" rows={3} className={inputCls} value={explicacion} onChange={(e) => setExplicacion(e.target.value)} {...aria("g-expl", errores.explicacion)} />
                </Campo>
              )}
            </>
          )}

          {nuevo === "Reparado" && (
            <Campo id="g-frep" etiqueta="Fecha de reparación" requerido error={errores.fecha_reparacion} ayuda="No puede ser futura ni anterior a la fecha del reporte.">
              <input id="g-frep" type="date" max={hoyISO()} className={inputCls} value={fechaRep} onChange={(e) => setFechaRep(e.target.value)} {...aria("g-frep", errores.fecha_reparacion)} />
            </Campo>
          )}

          {nuevo === "Programado" && (
            <>
              <Campo id="g-cuad" etiqueta="Cuadrilla" requerido error={errores.cuadrilla_id} ayuda={cuadrillas.data?.length === 0 ? "No hay cuadrillas; el coordinador debe crearlas." : undefined}>
                <select id="g-cuad" className={inputCls} value={cuadrilla} onChange={(e) => setCuadrilla(e.target.value)} {...aria("g-cuad", errores.cuadrilla_id)}>
                  <option value="">Elige una cuadrilla…</option>
                  {cuadrillas.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo id="g-fprog" etiqueta="Fecha programada" requerido error={errores.fecha_programada}>
                <input id="g-fprog" type="date" min={hoyISO()} className={inputCls} value={fechaProg} onChange={(e) => setFechaProg(e.target.value)} {...aria("g-fprog", errores.fecha_programada)} />
              </Campo>
            </>
          )}

          <Campo id="g-com" etiqueta="Comentario público (opcional)" ayuda={`${comentario.length} / 500 caracteres`}>
            <textarea id="g-com" rows={3} maxLength={500} className={inputCls} value={comentario} onChange={(e) => setComentario(e.target.value)} />
          </Campo>

          <div className="flex flex-wrap gap-2">
            <button type="submit" className={btnPrimario} disabled={enviando}>
              {enviando ? "Guardando…" : "Guardar cambio de estado"}
            </button>
            <Link to={`/reporte/${r.folio}`} className={btnSecundario}>
              Cancelar
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
