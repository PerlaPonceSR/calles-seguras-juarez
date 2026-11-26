import { Link } from "react-router-dom";
import type { Reporte } from "../api/types";
import { NIVELES_AGUA, antiguedad, distancia } from "../lib/format";
import { Icono, Insignia } from "./ui";

export default function ReporteCard({ r }: { r: Reporte }) {
  const esBache = r.categoria === "bache";
  const intransitable = r.nivel_agua === "intransitable";
  const vivo = r.estado === "Activo" || r.estado === "En reparación";
  return (
    <li>
      <Link
        to={`/reporte/${r.folio}`}
        className={`group block rounded-[14px] bg-tertiary-container p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover ${
          intransitable ? "ring-1 ring-error" : ""
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-container-high text-secondary">
              <Icono nombre={esBache ? "report" : "water_drop"} className="text-[20px] transition-transform group-hover:scale-110" />
            </span>
            <span className="flex flex-col">
              <span className="font-label-md text-label-md text-on-surface">{esBache ? (r.tipo_dano_nombre ?? "Bache") : "Encharcamiento"}</span>
              <span className="flex items-center gap-1.5 font-mono text-body-sm font-bold tracking-wide text-secondary">
                {vivo && <span className="h-2 w-2 animate-pulse rounded-full bg-secondary" aria-hidden="true" />}
                {r.folio}
              </span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {intransitable && (
              <span className="inline-flex items-center gap-1 rounded bg-error-container px-2.5 py-1 font-label-gold-tag text-label-gold-tag font-bold uppercase text-on-error-container">
                <Icono nombre="warning" className="text-[16px]" /> Intransitable
              </span>
            )}
            {r.sin_validar && (
              <span className="rounded border border-outline/60 px-2.5 py-1 font-label-md text-[12px] text-on-surface-variant">Sin validar</span>
            )}
            <Insignia estado={r.estado} />
          </div>
        </div>
        <p className="mt-3 font-body-lg text-body-lg font-medium text-on-surface">{r.calle}</p>
        <p className="font-body-md text-body-md text-outline">
          {r.colonia ?? "Colonia no indicada"}
          {esBache && r.severidad ? ` · Severidad ${r.severidad}` : ""}
          {!esBache && r.nivel_agua ? ` · ${NIVELES_AGUA[r.nivel_agua] ?? r.nivel_agua}` : ""}
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-body-sm text-body-sm text-on-surface-variant">
          <span>{antiguedad(r.creado_en)}</span>
          <span>
            {r.confirmaciones} {r.confirmaciones === 1 ? "confirmación" : "confirmaciones"}
          </span>
          {r.distancia_m !== null && <span className="font-semibold text-secondary">{distancia(r.distancia_m)}</span>}
        </p>
      </Link>
    </li>
  );
}
