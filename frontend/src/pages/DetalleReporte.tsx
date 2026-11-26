import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError, api } from "../api/client";
import type { Detalle } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { Aviso, ErrorBox, Icono, Insignia, Spinner, btnPrimario, btnSecundario, tarjeta } from "../components/ui";
import { CARRILES, NIVELES_AGUA, PROFUNDIDADES, TAMANOS, fecha, fechaHora } from "../lib/format";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

function Dato({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-body-sm text-on-surface-variant">{titulo}</dt>
      <dd className="text-body-md text-on-surface">{children}</dd>
    </div>
  );
}

export default function DetalleReporte() {
  const { folio = "" } = useParams();
  useDocumentTitle(`Reporte ${folio}`);
  const { user } = useAuth();
  const { data: r, cargando, error, recargar, refrescar } = useFetch((signal) => api<Detalle>(`/reportes/${folio}`, { signal }), [folio]);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);
  const [copiado, setCopiado] = useState(false);

  const responder = async (tipo: "sigue" | "desmentido") => {
    setEnviando(true);
    setResultado(null);
    try {
      await api<Detalle>(`/reportes/${folio}/confirmaciones`, { method: "POST", body: { tipo } });
      setResultado({ tipo: "exito", texto: tipo === "sigue" ? "¡Gracias! Registramos tu confirmación." : "Gracias, registramos que ya no hay agua." });
      refrescar();
    } catch (e) {
      setResultado({ tipo: "error", texto: e instanceof ApiError ? e.message : "No se pudo registrar tu respuesta." });
    } finally {
      setEnviando(false);
    }
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      /* sin portapapeles */
    }
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 2500);
  };

  if (cargando) return <Spinner texto="Cargando el reporte…" />;
  if (error || !r) return <ErrorBox mensaje={error ?? "No encontramos el reporte."} onReintentar={recargar} />;

  const esBache = r.categoria === "bache";

  return (
    <article className="flex flex-col gap-6" aria-labelledby="titulo-reporte">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-body-sm text-on-surface-variant">
            <Link to="/consultas" className="underline">
              Consultar reportes
            </Link>{" "}
            / {r.folio}
          </p>
          <h1 id="titulo-reporte" className="mt-1 flex flex-wrap items-center gap-3 text-headline-lg font-headline-lg">
            <Icono nombre={esBache ? "report" : "water_drop"} className="text-primary" />
            {esBache ? (r.tipo_dano_nombre ?? "Bache") : "Encharcamiento"} · {r.folio}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {r.sin_validar && <span className="rounded-full border border-outline px-3 py-1 text-body-sm">Sin validar</span>}
          <Insignia estado={r.estado} />
        </div>
      </header>

      {r.estado === "Rechazado" && (
        <Aviso tipo="error">
          <p className="font-semibold">Este reporte fue rechazado.</p>
          <p>Motivo: {r.motivo_rechazo ?? "No indicado"}</p>
          {r.explicacion_rechazo && <p>{r.explicacion_rechazo}</p>}
        </Aviso>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className={`${tarjeta} lg:col-span-2`} aria-labelledby="datos-reporte">
          <h2 id="datos-reporte" className="mb-4 text-headline-sm font-headline-sm">
            Datos del reporte
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Dato titulo="Calle o referencia">{r.calle}</Dato>
            <Dato titulo="Colonia">{r.colonia ?? "No indicada"}</Dato>
            <Dato titulo="Coordenadas">
              {r.lat.toFixed(5)}, {r.lng.toFixed(5)}
            </Dato>
            <Dato titulo="Reporte original (hora de Juárez)">{fechaHora(r.creado_en)}</Dato>
            {esBache ? (
              <>
                <Dato titulo="Severidad">{r.severidad ?? "—"}</Dato>
                {r.tamano && <Dato titulo="Tamaño">{TAMANOS[r.tamano]}</Dato>}
                {r.profundidad && <Dato titulo="Profundidad">{PROFUNDIDADES[r.profundidad]}</Dato>}
                {r.carril && <Dato titulo="Carril afectado">{CARRILES[r.carril]}</Dato>}
                {r.senalizado !== null && <Dato titulo="¿Está señalizado?">{r.senalizado ? "Sí" : "No"}</Dato>}
                <Dato titulo="Longevidad">
                  {r.longevidad_dias} {r.longevidad_dias === 1 ? "día" : "días"}
                  {r.fecha_reparacion ? " (hasta su reparación)" : " (sigue abierto)"}
                </Dato>
                {r.fecha_reparacion && <Dato titulo="Fecha de reparación">{fecha(r.fecha_reparacion)}</Dato>}
                {r.cuadrilla && <Dato titulo="Cuadrilla asignada">{r.cuadrilla}</Dato>}
                {r.fecha_programada && <Dato titulo="Fecha programada">{fecha(r.fecha_programada)}</Dato>}
              </>
            ) : (
              <>
                <Dato titulo="Nivel del agua">{r.nivel_agua ? NIVELES_AGUA[r.nivel_agua] : "—"}</Dato>
                {r.riesgo_personas !== null && <Dato titulo="Vehículos varados o personas en riesgo">{r.riesgo_personas ? "Sí" : "No"}</Dato>}
                {r.estado === "Activo" && <Dato titulo="Vigente hasta">{fechaHora(r.vigente_hasta)}</Dato>}
                <Dato titulo="Respuestas «ya no hay agua»">{r.desmentidos}</Dato>
              </>
            )}
            <Dato titulo="Confirmaciones">{r.confirmaciones}</Dato>
            <Dato titulo="Última confirmación">{r.ultima_actividad ? fechaHora(r.ultima_actividad) : "Sin confirmaciones"}</Dato>
          </dl>
          {r.descripcion && (
            <div className="mt-4">
              <h3 className="text-body-sm text-on-surface-variant">Descripción</h3>
              <p className="whitespace-pre-line text-body-md">{r.descripcion}</p>
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-4" aria-label="Acciones">
          <div className={tarjeta}>
            <h2 className="mb-3 text-headline-sm font-headline-sm">Acciones</h2>
            {resultado && <div className="mb-3"><Aviso tipo={resultado.tipo}>{resultado.texto}</Aviso></div>}
            <div className="flex flex-col gap-2">
              {r.puede_confirmar && esBache && (
                <button type="button" className={btnPrimario} disabled={enviando} onClick={() => void responder("sigue")}>
                  <Icono nombre="thumb_up" /> Sigue ahí (confirmar)
                </button>
              )}
              {r.puede_confirmar && !esBache && (
                <>
                  <button type="button" className={btnPrimario} disabled={enviando} onClick={() => void responder("sigue")}>
                    <Icono nombre="water_drop" /> Sigue ahí
                  </button>
                  <button type="button" className={btnSecundario} disabled={enviando} onClick={() => void responder("desmentido")}>
                    <Icono nombre="check" /> Ya no hay agua
                  </button>
                </>
              )}
              {!user && (r.estado === "Activo" || (esBache && r.estado !== "Reparado" && r.estado !== "Rechazado")) && (
                <p className="text-body-md text-on-surface-variant">
                  <Link to="/acceso" state={{ desde: `/reporte/${r.folio}` }} className="underline">
                    Inicia sesión
                  </Link>{" "}
                  para confirmar este reporte.
                </p>
              )}
              {user && r.es_mio && <p className="text-body-md text-on-surface-variant">Este reporte es tuyo; no puedes confirmarlo.</p>}
              {user && r.ya_respondi && <p className="text-body-md text-on-surface-variant">Ya respondiste sobre este reporte.</p>}
              {r.transiciones_permitidas.length > 0 && (
                <Link to={`/gestion/${r.folio}`} className={btnSecundario}>
                  <Icono nombre="edit_note" /> Gestionar estado
                </Link>
              )}
              <button type="button" className={btnSecundario} onClick={() => void copiar()}>
                <Icono nombre={copiado ? "done" : "share"} /> {copiado ? "Enlace copiado" : "Compartir folio"}
              </button>
            </div>
          </div>
        </aside>
      </div>

      <section className={tarjeta} aria-labelledby="historia">
        <h2 id="historia" className="mb-4 text-headline-sm font-headline-sm">
          Historia del reporte
        </h2>
        {r.historial.length === 0 ? (
          <p className="text-on-surface-variant">Todavía no hay cambios de estado; el reporte está en «{r.estado}».</p>
        ) : (
          <ol className="flex flex-col gap-4 border-l-2 border-outline-variant pl-5">
            {r.historial.map((h, i) => (
              <li key={`${h.creado_en}-${i}`} className="relative">
                <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-primary" aria-hidden="true" />
                <p className="flex flex-wrap items-center gap-2 text-body-md">
                  {h.estado_anterior && <Insignia estado={h.estado_anterior} />}
                  {h.estado_anterior && <Icono nombre="arrow_forward" className="text-[16px]" />}
                  <Insignia estado={h.estado_nuevo} />
                </p>
                <p className="text-body-sm text-on-surface-variant">{fechaHora(h.creado_en)}</p>
                {h.comentario && <p className="mt-1 text-body-md">{h.comentario}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </article>
  );
}
