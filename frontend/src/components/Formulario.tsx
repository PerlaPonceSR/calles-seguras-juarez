import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError, api } from "../api/client";
import type { Reporte } from "../api/types";
import { fechaHora } from "../lib/format";
import ReporteCard from "./ReporteCard";
import { Aviso, Icono, btnPrimario, btnSecundario } from "./ui";

export function Radios({
  legend,
  nombre,
  opciones,
  valor,
  onCambiar,
  error,
  requerido,
}: {
  legend: string;
  nombre: string;
  opciones: { valor: string; etiqueta: string }[];
  valor: string;
  onCambiar: (v: string) => void;
  error?: string;
  requerido?: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? `${nombre}-error` : undefined}>
      <legend className="mb-1 font-label-md text-label-md text-on-surface">
        {legend}
        {requerido && (
          <span aria-hidden="true" className="text-error">
            {" "}
            *
          </span>
        )}
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {opciones.map((o) => (
          <label
            key={o.valor}
            className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-body-md transition-all hover:bg-surface-container-highest ${
              valor === o.valor ? "bg-surface-container-highest text-secondary-fixed ring-1 ring-secondary shadow-glow" : "bg-surface-container-high text-on-surface"
            }`}
          >
            <input type="radio" name={nombre} value={o.valor} checked={valor === o.valor} onChange={() => onCambiar(o.valor)} className="h-4 w-4 accent-[#a3cddc]" />
            {o.etiqueta}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${nombre}-error`} role="alert" className="flex items-center gap-1 text-body-sm text-error">
          <Icono nombre="error" className="text-[16px]" />
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** HU-02.3 / HU-03.1 CA4: se ofrece confirmar el reporte existente en lugar de crear otro. */
export function DuplicadosPanel({
  duplicados,
  enviando,
  onForzar,
  onCancelar,
}: {
  duplicados: Reporte[];
  enviando: boolean;
  onForzar: () => void;
  onCancelar: () => void;
}) {
  const navigate = useNavigate();
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const confirmar = async (folio: string) => {
    setOcupado(true);
    setMensaje(null);
    try {
      await api(`/reportes/${folio}/confirmaciones`, { method: "POST", body: { tipo: "sigue" } });
      navigate(`/reporte/${folio}`);
    } catch (e) {
      setMensaje(e instanceof ApiError ? e.message : "No se pudo confirmar el reporte.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-surface-container-low p-6 shadow-xl ring-1 ring-secondary" aria-labelledby="titulo-duplicados">
      <h2 id="titulo-duplicados" className="font-headline-md text-headline-md text-secondary-fixed">
        Ya existe un reporte muy cerca de ese punto
      </h2>
      <p className="text-on-surface-variant">Si es el mismo daño, confírmalo en lugar de crear uno nuevo; así las cifras son reales.</p>
      {mensaje && <Aviso tipo="error">{mensaje}</Aviso>}
      <div className="flex flex-col gap-4">
        {duplicados.map((d) => (
          <div key={d.folio} className="flex flex-col gap-2">
            <ul>
              <ReporteCard r={d} />
            </ul>
            <button type="button" className={btnPrimario} disabled={ocupado || enviando} onClick={() => void confirmar(d.folio)}>
              <Icono nombre="thumb_up" /> Confirmar el reporte {d.folio}
            </button>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnSecundario} disabled={enviando} onClick={onForzar}>
          Es un daño distinto, reportarlo de todos modos
        </button>
        <button type="button" className={btnSecundario} onClick={onCancelar}>
          Volver al formulario
        </button>
      </div>
    </section>
  );
}

export function ExitoReporte({ r, onOtro }: { r: Reporte; onOtro: () => void }) {
  return (
    <section className="mx-auto flex max-w-xl flex-col gap-4 text-center" aria-live="polite">
      <Icono nombre="check_circle" className="text-[56px] text-secondary drop-shadow-[0_0_12px_rgba(163,205,220,0.5)]" />
      <h1 className="font-headline-xl text-headline-xl-mobile text-secondary-fixed sm:text-headline-xl">¡Reporte recibido!</h1>
      <p className="font-mono text-numeric-metric font-bold tracking-wide text-secondary">{r.folio}</p>
      <p className="text-on-surface-variant">
        Registrado el {fechaHora(r.creado_en)} (hora de Juárez) con estado <strong className="text-on-surface">{r.estado}</strong>.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link to={`/reporte/${r.folio}`} className={btnPrimario}>
          Ver el reporte
        </Link>
        <Link to="/mis-reportes" className={btnSecundario}>
          Mis reportes
        </Link>
        <button type="button" className={btnSecundario} onClick={onOtro}>
          Reportar otro
        </button>
      </div>
    </section>
  );
}

export function ubicacionANumeros(
  lat: string,
  lng: string,
): { lat?: number; lng?: number; errores: Record<string, string> } {
  const errores: Record<string, string> = {};
  const la = Number(lat.replace(",", "."));
  const lo = Number(lng.replace(",", "."));
  if (lat.trim() === "" || Number.isNaN(la) || la < -90 || la > 90) errores.lat = "Indica una latitud válida o elige una dirección.";
  if (lng.trim() === "" || Number.isNaN(lo) || lo < -180 || lo > 180) errores.lng = "Indica una longitud válida o elige una dirección.";
  return { lat: errores.lat ? undefined : la, lng: errores.lng ? undefined : lo, errores };
}
