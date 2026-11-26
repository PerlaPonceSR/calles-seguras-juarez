import { useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, api, descargar } from "../api/client";
import type { Catalogos } from "../api/types";
import { Aviso, Campo, ErrorBox, Icono, Spinner, btnPrimario, btnSecundario, inputCls, tarjeta } from "../components/ui";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

interface Tablero {
  total: number;
  por_tipo: { nombre: string; total: number }[];
  por_estado: { nombre: string; total: number }[];
  top_colonias_baches_abiertos: { colonia: string; baches_abiertos: number }[];
  tiempo_promedio_reparacion_dias: number | null;
  reportes_por_semana: { semana: string; total: number }[];
  baches_mas_longevos: { folio: string; calle: string; colonia: string | null; longevidad_dias: number }[];
  longevidad_por_colonia: { colonia: string; abiertos: number; promedio_dias: number }[];
}

function Tabla({ titulo, columnas, filas }: { titulo: string; columnas: string[]; filas: (string | number)[][] }) {
  return (
    <section className={tarjeta}>
      <h2 className="mb-3 text-headline-sm font-headline-sm">{titulo}</h2>
      {filas.length === 0 ? (
        <p className="text-on-surface-variant">Sin datos para los filtros elegidos.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-body-md">
            <caption className="sr-only">{titulo}</caption>
            <thead className="text-on-surface-variant">
              <tr>
                {columnas.map((c) => (
                  <th key={c} scope="col" className="px-2 py-2">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {filas.map((f, i) => (
                <tr key={i}>
                  {f.map((celda, j) => (
                    <td key={j} className="px-2 py-2">
                      {celda}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function TableroPagina() {
  useDocumentTitle("Tablero de indicadores");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [sector, setSector] = useState("");
  const [aplicado, setAplicado] = useState({ desde: "", hasta: "", sector: "" });
  const [msg, setMsg] = useState<string | null>(null);

  const cat = useFetch((signal) => api<Catalogos>("/catalogos", { signal }), []);
  const t = useFetch(
    (signal) => api<Tablero>("/admin/tablero", { params: { desde: aplicado.desde, hasta: aplicado.hasta, sector_id: aplicado.sector }, signal }),
    [aplicado.desde, aplicado.hasta, aplicado.sector],
  );

  const rangoInvalido = desde !== "" && hasta !== "" && desde > hasta;
  const maxSemana = Math.max(1, ...(t.data?.reportes_por_semana.map((s) => s.total) ?? [1]));

  const exportar = async () => {
    setMsg(null);
    try {
      await descargar("/admin/exportar.csv", "reportes_calles_seguras.csv", { desde: aplicado.desde, hasta: aplicado.hasta, sector_id: aplicado.sector });
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : "No se pudo exportar.");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-headline-lg font-headline-lg">Tablero de indicadores</h1>
          <p className="mt-1 text-on-surface-variant">Cifras para presentar ante la autoridad municipal.</p>
        </div>
        <button type="button" className={btnSecundario} onClick={() => void exportar()}>
          <Icono nombre="download" /> Exportar CSV
        </button>
      </header>
      {msg && <Aviso tipo="error">{msg}</Aviso>}

      <form
        className="grid gap-4 rounded-xl border border-outline-variant bg-surface-container-low p-4 sm:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!rangoInvalido) setAplicado({ desde, hasta, sector });
        }}
      >
        <Campo id="t-desde" etiqueta="Desde">
          <input id="t-desde" type="date" className={inputCls} value={desde} onChange={(e) => setDesde(e.target.value)} />
        </Campo>
        <Campo id="t-hasta" etiqueta="Hasta" error={rangoInvalido ? "La fecha final no puede ser anterior a la inicial." : undefined}>
          <input id="t-hasta" type="date" className={inputCls} value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </Campo>
        <Campo id="t-sector" etiqueta="Sector">
          <select id="t-sector" className={inputCls} value={sector} onChange={(e) => setSector(e.target.value)}>
            <option value="">Todos</option>
            {cat.data?.sectores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <div className="flex items-end">
          <button type="submit" className={btnPrimario}>
            Aplicar filtros
          </button>
        </div>
      </form>

      {t.cargando && <Spinner texto="Calculando indicadores…" />}
      {t.error && <ErrorBox mensaje={t.error} onReintentar={t.recargar} />}
      {t.data && (
        <>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className={tarjeta}>
              <dt className="text-on-surface-variant">Total de reportes</dt>
              <dd className="text-numeric-metric font-numeric-metric">{t.data.total}</dd>
              <p className="text-body-sm text-on-surface-variant">
                Incluye rechazados. <Link to="/consultas" className="underline">Compáralo con la consulta</Link> usando los mismos filtros.
              </p>
            </div>
            <div className={tarjeta}>
              <dt className="text-on-surface-variant">Tiempo promedio de reparación (Validado → Reparado)</dt>
              <dd className="text-numeric-metric font-numeric-metric">
                {t.data.tiempo_promedio_reparacion_dias === null ? "—" : `${t.data.tiempo_promedio_reparacion_dias} días`}
              </dd>
            </div>
          </dl>

          <div className="grid gap-6 lg:grid-cols-2">
            <Tabla titulo="Reportes por tipo" columnas={["Tipo", "Total"]} filas={t.data.por_tipo.map((x) => [x.nombre, x.total])} />
            <Tabla titulo="Reportes por estado" columnas={["Estado", "Total"]} filas={t.data.por_estado.map((x) => [x.nombre, x.total])} />
          </div>

          <section className={tarjeta} aria-labelledby="semanas">
            <h2 id="semanas" className="mb-3 text-headline-sm font-headline-sm">
              Reportes recibidos por semana (últimas 12)
            </h2>
            <div className="flex h-48 items-end gap-1 sm:gap-2" role="img" aria-label={`Gráfica de barras: ${t.data.reportes_por_semana.map((s) => `semana del ${s.semana}: ${s.total}`).join("; ")}`}>
              {t.data.reportes_por_semana.map((s) => (
                <div key={s.semana} className="flex h-full flex-1 flex-col justify-end text-center">
                  <span className="text-body-sm text-on-surface">{s.total}</span>
                  <div className="w-full rounded-t bg-primary-container" style={{ height: `${(s.total / maxSemana) * 100}%`, minHeight: s.total > 0 ? 4 : 1 }} />
                </div>
              ))}
            </div>
            <div className="mt-1 flex gap-1 sm:gap-2" aria-hidden="true">
              {t.data.reportes_por_semana.map((s) => (
                <span key={s.semana} className="flex-1 text-center text-[10px] text-on-surface-variant sm:text-body-sm">
                  {s.semana.slice(8, 10)}/{s.semana.slice(5, 7)}
                </span>
              ))}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Tabla titulo="10 colonias con más baches abiertos" columnas={["Colonia", "Baches abiertos"]} filas={t.data.top_colonias_baches_abiertos.map((x) => [x.colonia, x.baches_abiertos])} />
            <Tabla
              titulo="10 baches abiertos con mayor longevidad"
              columnas={["Folio", "Calle", "Colonia", "Días"]}
              filas={t.data.baches_mas_longevos.map((x) => [x.folio, x.calle, x.colonia ?? "—", x.longevidad_dias])}
            />
          </div>
          <Tabla
            titulo="Longevidad promedio de baches abiertos, por colonia"
            columnas={["Colonia", "Baches abiertos", "Promedio (días)"]}
            filas={t.data.longevidad_por_colonia.map((x) => [x.colonia, x.abiertos, x.promedio_dias])}
          />
        </>
      )}
    </div>
  );
}
