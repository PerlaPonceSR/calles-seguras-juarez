import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import type { Catalogos, Pagina, Reporte } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import ReporteCard from "../components/ReporteCard";
import { PageHeader, ErrorBox, Icono, Pagination, Spinner, Vacio, btnPrimario, btnSecundario, inputCls, Campo } from "../components/ui";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

interface Filtros {
  q: string;
  categoria: string;
  tipo_dano: string;
  estado: string;
  colonia_id: string;
  severidad: string;
  desde: string;
  hasta: string;
  solo_activos: boolean;
  incluir_rechazados: boolean;
}

const INICIAL: Filtros = {
  q: "",
  categoria: "",
  tipo_dano: "",
  estado: "",
  colonia_id: "",
  severidad: "",
  desde: "",
  hasta: "",
  solo_activos: true,
  incluir_rechazados: false,
};

export default function Consultas() {
  useDocumentTitle("Consultar reportes");
  const { user } = useAuth();
  // La búsqueda de la cabecera llega como /consultas?q=...
  const [pagina, setPagina] = useState(1);
  const [params] = useSearchParams();
  const qUrl = params.get("q") ?? "";
  const [borrador, setBorrador] = useState<Filtros>({ ...INICIAL, q: qUrl });
  const [aplicado, setAplicado] = useState<Filtros>({ ...INICIAL, q: qUrl });
  useEffect(() => {
    setBorrador((b) => ({ ...b, q: qUrl }));
    setAplicado((a) => ({ ...a, q: qUrl }));
    setPagina(1);
  }, [qUrl]);
  const personal = user?.rol === "moderador" || user?.rol === "coordinador";

  const catalogos = useFetch((signal) => api<Catalogos>("/catalogos", { signal }), []);
  const lista = useFetch(
    (signal) =>
      api<Pagina<Reporte>>("/reportes", {
        signal,
        params: {
          q: aplicado.q.trim(),
          categoria: aplicado.categoria,
          tipo_dano: aplicado.tipo_dano,
          estado: aplicado.estado,
          colonia_id: aplicado.colonia_id,
          severidad: aplicado.severidad,
          desde: aplicado.desde,
          hasta: aplicado.hasta,
          solo_activos: aplicado.solo_activos && !aplicado.estado,
          incluir_rechazados: aplicado.incluir_rechazados,
          pagina,
        },
      }),
    [JSON.stringify(aplicado), pagina],
  );

  // HU-08.3: los reportes nuevos aparecen solos, sin recargar (cada 30 s)
  const { refrescar } = lista;
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") refrescar();
    }, 30000);
    return () => window.clearInterval(t);
  }, [refrescar]);

  const actualizar = <K extends keyof Filtros>(k: K, v: Filtros[K]) => setBorrador((b) => ({ ...b, [k]: v }));
  const aplicar = () => {
    if (borrador.desde && borrador.hasta && borrador.desde > borrador.hasta) return;
    setPagina(1);
    setAplicado(borrador);
  };
  const limpiar = () => {
    setBorrador(INICIAL);
    setAplicado(INICIAL);
    setPagina(1);
  };
  const rangoInvalido = borrador.desde !== "" && borrador.hasta !== "" && borrador.desde > borrador.hasta;
  const cat = catalogos.data;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader etiqueta="Consulta pública" titulo="Consultar reportes" descripcion="Busca por calle o folio y combina los filtros que necesites." />

      <form
        className="grid gap-4 rounded-2xl bg-surface-container-low p-6 shadow-xl sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          aplicar();
        }}
      >
        <div className="sm:col-span-2">
          <Campo id="f-q" etiqueta="Calle o folio">
            <input id="f-q" type="search" className={inputCls} value={borrador.q} onChange={(e) => actualizar("q", e.target.value)} placeholder="Ej. Tecnológico o BCH-2026-000012" />
          </Campo>
        </div>
        <Campo id="f-categoria" etiqueta="Tipo de reporte">
          <select id="f-categoria" className={inputCls} value={borrador.categoria} onChange={(e) => actualizar("categoria", e.target.value)}>
            <option value="">Baches y encharcamientos</option>
            <option value="bache">Solo baches</option>
            <option value="encharcamiento">Solo encharcamientos</option>
          </select>
        </Campo>
        <Campo id="f-tipo" etiqueta="Tipo de daño">
          <select id="f-tipo" className={inputCls} value={borrador.tipo_dano} onChange={(e) => actualizar("tipo_dano", e.target.value)}>
            <option value="">Todos</option>
            {cat?.tipos_dano.map((t) => (
              <option key={t.clave} value={t.clave}>
                {t.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="f-estado" etiqueta="Estado">
          <select id="f-estado" className={inputCls} value={borrador.estado} onChange={(e) => actualizar("estado", e.target.value)}>
            <option value="">Todos</option>
            {[...(cat?.estados_bache ?? []), ...(cat?.estados_encharcamiento ?? [])]
              .filter((e, i, arr) => arr.indexOf(e) === i)
              .filter((e) => personal || e !== "Rechazado")
              .map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
          </select>
        </Campo>
        <Campo id="f-colonia" etiqueta="Colonia">
          <select id="f-colonia" className={inputCls} value={borrador.colonia_id} onChange={(e) => actualizar("colonia_id", e.target.value)}>
            <option value="">Todas</option>
            {cat?.colonias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id="f-severidad" etiqueta="Severidad (baches)">
          <select id="f-severidad" className={inputCls} value={borrador.severidad} onChange={(e) => actualizar("severidad", e.target.value)}>
            <option value="">Todas</option>
            <option value="Baja">Baja</option>
            <option value="Media">Media</option>
            <option value="Alta">Alta</option>
          </select>
        </Campo>
        <Campo id="f-desde" etiqueta="Desde">
          <input id="f-desde" type="date" className={inputCls} value={borrador.desde} onChange={(e) => actualizar("desde", e.target.value)} />
        </Campo>
        <Campo id="f-hasta" etiqueta="Hasta" error={rangoInvalido ? "La fecha final no puede ser anterior a la inicial." : undefined}>
          <input id="f-hasta" type="date" className={inputCls} value={borrador.hasta} onChange={(e) => actualizar("hasta", e.target.value)} />
        </Campo>
        <div className="flex flex-col justify-end gap-2 sm:col-span-2">
          <label className="flex items-center gap-2 text-body-md">
            <input type="checkbox" checked={borrador.solo_activos} onChange={(e) => actualizar("solo_activos", e.target.checked)} className="h-4 w-4" />
            Solo reportes activos (si eliges un estado, se ignora)
          </label>
          {personal && (
            <label className="flex items-center gap-2 text-body-md">
              <input type="checkbox" checked={borrador.incluir_rechazados} onChange={(e) => actualizar("incluir_rechazados", e.target.checked)} className="h-4 w-4" />
              Incluir rechazados
            </label>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" className={btnPrimario}>
            <Icono nombre="filter_alt" /> Aplicar filtros
          </button>
          <button type="button" className={btnSecundario} onClick={limpiar}>
            Limpiar filtros
          </button>
        </div>
      </form>

      <section aria-live="polite" aria-label="Resultados">
        {lista.cargando && <Spinner texto="Buscando reportes…" />}
        {lista.error && <ErrorBox mensaje={lista.error} onReintentar={lista.recargar} />}
        {lista.data && !lista.cargando && (
          <>
            <p className="mb-3 text-on-surface-variant">
              {lista.data.total} {lista.data.total === 1 ? "resultado" : "resultados"}
            </p>
            {lista.data.items.length === 0 ? (
              <Vacio icono="search_off" titulo="Ningún reporte cumple esos filtros">
                <button type="button" className={`${btnSecundario} mt-2`} onClick={limpiar}>
                  Limpiar filtros
                </button>
              </Vacio>
            ) : (
              <>
                <ul className="grid gap-3 md:grid-cols-2">
                  {lista.data.items.map((r) => (
                    <ReporteCard key={r.folio} r={r} />
                  ))}
                </ul>
                <Pagination pagina={lista.data.pagina} total={lista.data.total} tam={lista.data.tam} onCambiar={setPagina} />
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
