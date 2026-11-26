import { useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, api } from "../api/client";
import type { Catalogos, Pagina, Reporte } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import ReporteCard from "../components/ReporteCard";
import { Aviso, Campo, ErrorBox, Icono, Modal, Pagination, Spinner, Vacio, aria, btnPeligro, btnPrimario, btnSecundario, inputCls } from "../components/ui";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

type Accion = { r: Reporte; tipo: "Validado" | "Rechazado" };

export default function Bandeja() {
  useDocumentTitle("Bandeja de moderación");
  const { user } = useAuth();
  const esModerador = user?.rol === "moderador";
  const [categoria, setCategoria] = useState<"bache" | "encharcamiento">("bache");
  const [colonia, setColonia] = useState("");
  const [tipo, setTipo] = useState("");
  const [pagina, setPagina] = useState(1);
  const [accion, setAccion] = useState<Accion | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const cat = useFetch((signal) => api<Catalogos>("/catalogos", { signal }), []);
  const lista = useFetch(
    (signal) =>
      api<Pagina<Reporte>>("/moderacion/bandeja", {
        params: { categoria, colonia_id: colonia, tipo_dano: tipo, pagina },
        signal,
      }),
    [categoria, colonia, tipo, pagina],
  );

  const pestana = (activa: boolean) =>
    `rounded-lg px-4 py-2 font-label-md text-label-md ${activa ? "bg-primary-container text-on-primary" : "bg-surface-container text-on-surface-variant hover:text-on-surface"}`;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-headline-lg font-headline-lg">Bandeja de moderación</h1>
        <p className="mt-1 text-on-surface-variant">Del reporte más antiguo al más reciente.</p>
      </header>

      {!esModerador && <Aviso tipo="info">Como coordinador puedes consultar la bandeja; validar y rechazar corresponde a los moderadores.</Aviso>}
      {msg && <Aviso tipo="exito">{msg}</Aviso>}

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex gap-2" role="group" aria-label="Tipo de reporte">
          <button type="button" className={pestana(categoria === "bache")} aria-pressed={categoria === "bache"} onClick={() => { setCategoria("bache"); setPagina(1); }}>
            Baches nuevos
          </button>
          <button type="button" className={pestana(categoria === "encharcamiento")} aria-pressed={categoria === "encharcamiento"} onClick={() => { setCategoria("encharcamiento"); setPagina(1); }}>
            Encharcamientos activos
          </button>
        </div>
        <Campo id="b-colonia" etiqueta="Colonia">
          <select id="b-colonia" className={inputCls} value={colonia} onChange={(e) => { setColonia(e.target.value); setPagina(1); }}>
            <option value="">Todas</option>
            {cat.data?.colonias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Campo>
        {categoria === "bache" && (
          <Campo id="b-tipo" etiqueta="Tipo de daño">
            <select id="b-tipo" className={inputCls} value={tipo} onChange={(e) => { setTipo(e.target.value); setPagina(1); }}>
              <option value="">Todos</option>
              {cat.data?.tipos_dano.map((t) => (
                <option key={t.clave} value={t.clave}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </Campo>
        )}
      </div>

      {lista.cargando && <Spinner texto="Cargando la bandeja…" />}
      {lista.error && <ErrorBox mensaje={lista.error} onReintentar={lista.recargar} />}
      {lista.data &&
        (lista.data.items.length === 0 ? (
          <Vacio icono="inbox" titulo="La bandeja está vacía">
            <p>No hay reportes pendientes con esos filtros.</p>
          </Vacio>
        ) : (
          <>
            <p className="text-on-surface-variant">{lista.data.total} por revisar</p>
            <div className="flex flex-col gap-4">
              {lista.data.items.map((r) => (
                <div key={r.folio} className="flex flex-col gap-2">
                  <ul>
                    <ReporteCard r={r} />
                  </ul>
                  <div className="flex flex-wrap gap-2">
                    {esModerador && categoria === "bache" && (
                      <button type="button" className={btnPrimario} onClick={() => setAccion({ r, tipo: "Validado" })}>
                        <Icono nombre="verified" /> Validar
                      </button>
                    )}
                    {esModerador && (
                      <button type="button" className={btnPeligro} onClick={() => setAccion({ r, tipo: "Rechazado" })}>
                        <Icono nombre="block" /> Rechazar
                      </button>
                    )}
                    <Link to={`/reporte/${r.folio}`} className={btnSecundario}>
                      Ver detalle
                    </Link>
                  </div>
                </div>
              ))}
            </div>
            <Pagination pagina={lista.data.pagina} total={lista.data.total} tam={lista.data.tam} onCambiar={setPagina} />
          </>
        ))}

      {accion && (
        <ModalDictamen
          accion={accion}
          motivos={cat.data?.motivos_rechazo ?? []}
          onCerrar={() => setAccion(null)}
          onListo={(texto) => {
            setAccion(null);
            setMsg(texto);
            lista.recargar();
          }}
        />
      )}
    </div>
  );
}

function ModalDictamen({
  accion,
  motivos,
  onCerrar,
  onListo,
}: {
  accion: Accion;
  motivos: Catalogos["motivos_rechazo"];
  onCerrar: () => void;
  onListo: (texto: string) => void;
}) {
  const rechazar = accion.tipo === "Rechazado";
  const [motivo, setMotivo] = useState("");
  const [explicacion, setExplicacion] = useState("");
  const [comentario, setComentario] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const elegido = motivos.find((m) => String(m.id) === motivo);

  const enviar = async () => {
    const e: Record<string, string> = {};
    if (rechazar && !motivo) e.motivo_rechazo_id = "Elige un motivo de rechazo.";
    if (rechazar && elegido?.requiere_explicacion && explicacion.trim().length < 30) e.explicacion = "Escribe una explicación de al menos 30 caracteres.";
    setErrores(e);
    if (Object.keys(e).length) return;
    setEnviando(true);
    try {
      await api(`/reportes/${accion.r.folio}/estado`, {
        method: "POST",
        body: {
          estado_nuevo: accion.tipo,
          comentario: comentario.trim() || null,
          motivo_rechazo_id: rechazar ? Number(motivo) : null,
          explicacion: rechazar ? explicacion.trim() || null : null,
        },
      });
      onListo(rechazar ? `Reporte ${accion.r.folio} rechazado.` : `Reporte ${accion.r.folio} validado.`);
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
    <Modal titulo={`${rechazar ? "Rechazar" : "Validar"} ${accion.r.folio}`} onCerrar={onCerrar}>
      <div className="flex flex-col gap-4">
        {general && <Aviso tipo="error">{general}</Aviso>}
        <p className="text-on-surface-variant">
          {accion.r.calle} · {accion.r.colonia ?? "Colonia no indicada"}
        </p>
        {rechazar && (
          <>
            <Campo id="d-motivo" etiqueta="Motivo del rechazo" requerido error={errores.motivo_rechazo_id}>
              <select id="d-motivo" className={inputCls} value={motivo} onChange={(e) => setMotivo(e.target.value)} {...aria("d-motivo", errores.motivo_rechazo_id)}>
                <option value="">Elige un motivo…</option>
                {motivos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </select>
            </Campo>
            {elegido?.requiere_explicacion && (
              <Campo id="d-expl" etiqueta="Explicación" requerido error={errores.explicacion} ayuda={`${explicacion.trim().length} / 30 mínimo`}>
                <textarea id="d-expl" rows={3} className={inputCls} value={explicacion} onChange={(e) => setExplicacion(e.target.value)} {...aria("d-expl", errores.explicacion)} />
              </Campo>
            )}
          </>
        )}
        <Campo id="d-com" etiqueta="Comentario público (opcional)">
          <textarea id="d-com" rows={2} maxLength={500} className={inputCls} value={comentario} onChange={(e) => setComentario(e.target.value)} />
        </Campo>
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecundario} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="button" className={rechazar ? btnPeligro : btnPrimario} disabled={enviando} onClick={() => void enviar()}>
            {enviando ? "Guardando…" : rechazar ? "Rechazar reporte" : "Validar reporte"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

