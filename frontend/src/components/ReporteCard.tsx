import { Link } from "react-router-dom";
import type { Reporte } from "../api/types";
import { NIVELES_AGUA, antiguedad, distancia } from "../lib/format";
import { Icono, Insignia } from "./ui";

export default function ReporteCard({ r }: { r: Reporte }) {
  const esBache = r.categoria === "bache";
  const intransitable = r.nivel_agua === "intransitable";
  return (
    <li>
      <Link
        to={`/reporte/${r.folio}`}
        className={`block rounded-xl border bg-surface-container-low p-4 transition hover:bg-surface-container ${
          intransitable ? "border-error ring-1 ring-error" : "border-outline-variant"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icono nombre={esBache ? "report" : "water_drop"} className="text-primary" />
            <span className="font-label-md text-label-md text-on-surface">
              {esBache ? (r.tipo_dano_nombre ?? "Bache") : "Encharcamiento"}
            </span>
            <span className="text-body-sm text-on-surface-variant">{r.folio}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {intransitable && (
              <span className="inline-flex items-center gap-1 rounded-full bg-error-container px-2.5 py-1 text-body-sm font-bold text-on-error-container">
                <Icono nombre="warning" className="text-[16px]" /> INTRANSITABLE
              </span>
            )}
            {r.sin_validar && (
              <span className="rounded-full border border-outline px-2.5 py-1 text-body-sm text-on-surface-variant">Sin validar</span>
            )}
            <Insignia estado={r.estado} />
          </div>
        </div>
        <p className="mt-2 text-body-lg text-on-surface">{r.calle}</p>
        <p className="text-body-md text-on-surface-variant">
          {r.colonia ?? "Colonia no indicada"}
          {esBache && r.severidad ? ` · Severidad ${r.severidad}` : ""}
          {!esBache && r.nivel_agua ? ` · ${NIVELES_AGUA[r.nivel_agua] ?? r.nivel_agua}` : ""}
        </p>
        <p className="mt-1 flex flex-wrap gap-x-4 text-body-sm text-on-surface-variant">
          <span>{antiguedad(r.creado_en)}</span>
          <span>
            {r.confirmaciones} {r.confirmaciones === 1 ? "confirmación" : "confirmaciones"}
          </span>
          {r.distancia_m !== null && <span className="font-semibold text-on-surface">{distancia(r.distancia_m)}</span>}
        </p>
      </Link>
    </li>
  );
}
