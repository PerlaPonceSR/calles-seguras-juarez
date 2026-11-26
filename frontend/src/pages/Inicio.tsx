import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Pagina, Reporte } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { ErrorBox, Icono, Spinner, Vacio, btnPrimario, btnSecundario, tarjeta } from "../components/ui";
import ReporteCard from "../components/ReporteCard";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

export default function Inicio() {
  useDocumentTitle("Inicio");
  const { user } = useAuth();
  const { data, cargando, error, recargar } = useFetch(async (signal) => {
    const [recientes, baches, enc] = await Promise.all([
      api<Pagina<Reporte>>("/reportes", { params: { solo_activos: true, tam: 6 }, signal }),
      api<Pagina<Reporte>>("/reportes", { params: { solo_activos: true, categoria: "bache", tam: 1 }, signal }),
      api<Pagina<Reporte>>("/reportes", { params: { solo_activos: true, categoria: "encharcamiento", tam: 1 }, signal }),
    ]);
    return { recientes: recientes.items, baches: baches.total, enc: enc.total };
  }, []);

  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="titulo-inicio" className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 sm:p-10">
        <p className="font-label-gold-tag text-label-gold-tag uppercase text-primary">Ciudad Juárez, Chihuahua</p>
        <h1 id="titulo-inicio" className="mt-2 max-w-3xl text-headline-xl-mobile font-headline-xl-mobile sm:text-headline-xl sm:font-headline-xl">
          Baches y encharcamientos, a la vista de todos
        </h1>
        <p className="mt-4 max-w-2xl text-body-lg text-on-surface-variant">
          Consulta qué calles conviene evitar antes de salir y reporta lo que encuentres en tu camino. Los reportes se validan, se
          les da seguimiento y no se repiten.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/zona" className={btnPrimario}>
            <Icono nombre="travel_explore" /> ¿Cómo está mi zona?
          </Link>
          <Link to="/consultas" className={btnSecundario}>
            <Icono nombre="list_alt" /> Consultar reportes
          </Link>
          {(!user || user.rol !== "enlace") && (
            <Link to="/reportar/bache" className={btnSecundario}>
              <Icono nombre="add_circle" /> Reportar un daño
            </Link>
          )}
        </div>
      </section>

      <section aria-labelledby="titulo-resumen">
        <h2 id="titulo-resumen" className="text-headline-md font-headline-md">
          Ahora mismo en la ciudad
        </h2>
        {cargando && <Spinner texto="Cargando reportes…" />}
        {error && <ErrorBox mensaje={error} onReintentar={recargar} />}
        {data && (
          <>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className={tarjeta}>
                <dt className="flex items-center gap-2 text-on-surface-variant">
                  <Icono nombre="report" /> Baches abiertos
                </dt>
                <dd className="mt-1 text-numeric-metric font-numeric-metric">{data.baches}</dd>
              </div>
              <div className={tarjeta}>
                <dt className="flex items-center gap-2 text-on-surface-variant">
                  <Icono nombre="water_drop" /> Encharcamientos activos
                </dt>
                <dd className="mt-1 text-numeric-metric font-numeric-metric">{data.enc}</dd>
              </div>
            </dl>

            <h3 className="mt-8 text-headline-sm font-headline-sm">Últimos reportes activos</h3>
            {data.recientes.length === 0 ? (
              <div className="mt-3">
                <Vacio titulo="Todavía no hay reportes activos">
                  <p>Sé la primera persona en reportar un daño.</p>
                </Vacio>
              </div>
            ) : (
              <ul className="mt-3 grid gap-3 md:grid-cols-2">
                {data.recientes.map((r) => (
                  <ReporteCard key={r.folio} r={r} />
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </div>
  );
}
