import { Link } from "react-router-dom";
import { useState } from "react";
import { api } from "../api/client";
import type { Pagina, Reporte } from "../api/types";
import ReporteCard from "../components/ReporteCard";
import { ErrorBox, Icono, Pagination, Spinner, Vacio, btnSecundario } from "../components/ui";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

export default function Asignados() {
  useDocumentTitle("Mis asignados");
  const [pagina, setPagina] = useState(1);
  const { data, cargando, error, recargar } = useFetch((signal) => api<Pagina<Reporte>>("/gestion/asignados", { params: { pagina }, signal }), [pagina]);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-headline-lg font-headline-lg">Baches asignados a mis cuadrillas</h1>
        <p className="mt-1 text-on-surface-variant">Solo ves los baches de las cuadrillas que tienes asignadas.</p>
      </header>
      {cargando && <Spinner />}
      {error && <ErrorBox mensaje={error} onReintentar={recargar} />}
      {data &&
        (data.items.length === 0 ? (
          <Vacio icono="assignment" titulo="Aún no tienes baches asignados" />
        ) : (
          <>
            <div className="flex flex-col gap-4">
              {data.items.map((r) => (
                <div key={r.folio} className="flex flex-col gap-2">
                  <ul>
                    <ReporteCard r={r} />
                  </ul>
                  {(r.estado === "Programado" || r.estado === "En reparación") && (
                    <Link to={`/gestion/${r.folio}`} className={`${btnSecundario} self-start`}>
                      <Icono nombre="edit_note" /> Actualizar avance
                    </Link>
                  )}
                </div>
              ))}
            </div>
            <Pagination pagina={data.pagina} total={data.total} tam={data.tam} onCambiar={setPagina} />
          </>
        ))}
    </div>
  );
}
