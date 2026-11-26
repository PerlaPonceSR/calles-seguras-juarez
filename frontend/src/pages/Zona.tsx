import { useState } from "react";
import { ApiError, api } from "../api/client";
import type { Reporte, ResultadoGeo } from "../api/types";
import ReporteCard from "../components/ReporteCard";
import { Aviso, Campo, ErrorBox, Icono, Spinner, Vacio, btnPrimario, btnSecundario, inputCls } from "../components/ui";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

interface Punto {
  lat: number;
  lng: number;
  etiqueta: string;
}

export default function Zona() {
  useDocumentTitle("¿Cómo está mi zona?");
  const [consulta, setConsulta] = useState("");
  const [candidatos, setCandidatos] = useState<ResultadoGeo[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [punto, setPunto] = useState<Punto | null>(null);

  const cercanos = useFetch(
    async (signal) => {
      if (!punto) return null;
      return api<{ radio_km: number; items: Reporte[] }>("/reportes/cercanos", {
        params: { lat: punto.lat, lng: punto.lng },
        signal,
      });
    },
    [punto?.lat, punto?.lng],
  );

  const buscar = async () => {
    if (consulta.trim().length < 3) {
      setMensaje("Escribe una dirección o cruce (mínimo 3 caracteres).");
      return;
    }
    setBuscando(true);
    setMensaje(null);
    setCandidatos([]);
    try {
      const r = await api<{ resultados: ResultadoGeo[] }>("/geo/buscar", { params: { q: consulta.trim() } });
      if (r.resultados.length === 0) setMensaje("No encontramos esa dirección. Intenta con otra o usa tu ubicación.");
      else if (r.resultados.length === 1) elegir(r.resultados[0]);
      else setCandidatos(r.resultados);
    } catch (e) {
      setMensaje(e instanceof ApiError ? e.message : "No se pudo buscar la dirección.");
    } finally {
      setBuscando(false);
    }
  };

  const elegir = (r: ResultadoGeo) => {
    setPunto({ lat: r.lat, lng: r.lng, etiqueta: r.direccion || r.calle });
    setCandidatos([]);
  };

  const usarUbicacion = () => {
    if (!navigator.geolocation) {
      setMensaje("Tu navegador no permite obtener la ubicación. Escribe una dirección.");
      return;
    }
    setMensaje(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => setPunto({ lat: pos.coords.latitude, lng: pos.coords.longitude, etiqueta: "Tu ubicación actual" }),
      () => setMensaje("No pudimos acceder a tu ubicación. Escribe una dirección."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-headline-lg font-headline-lg">¿Cómo está mi zona?</h1>
        <p className="mt-1 text-on-surface-variant">Encharcamientos activos y baches abiertos a 1 km o menos de un punto.</p>
      </header>

      <form
        className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-4 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void buscar();
        }}
      >
        <div className="flex-1">
          <Campo id="zona-direccion" etiqueta="Dirección o cruce">
            <input
              id="zona-direccion"
              type="search"
              className={inputCls}
              placeholder="Ej. Av. de las Torres y Av. Tecnológico"
              value={consulta}
              onChange={(e) => setConsulta(e.target.value)}
            />
          </Campo>
        </div>
        <button type="submit" className={btnPrimario} disabled={buscando}>
          <Icono nombre="search" /> Consultar
        </button>
        <button type="button" className={btnSecundario} onClick={usarUbicacion}>
          <Icono nombre="my_location" /> Usar mi ubicación
        </button>
      </form>

      {mensaje && <Aviso tipo="info">{mensaje}</Aviso>}

      {candidatos.length > 0 && (
        <section aria-label="¿Cuál de estas direcciones?">
          <p className="mb-2 text-on-surface-variant">Encontramos varias coincidencias, elige una:</p>
          <ul className="divide-y divide-outline-variant rounded-lg border border-outline-variant">
            {candidatos.map((c) => (
              <li key={`${c.lat}-${c.lng}`}>
                <button type="button" onClick={() => elegir(c)} className="w-full px-4 py-3 text-left hover:bg-surface-container-high">
                  <span className="block text-body-md">{c.calle}</span>
                  <span className="block text-body-sm text-on-surface-variant">{c.direccion}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {buscando && <Spinner texto="Buscando la dirección…" />}

      {punto && (
        <section aria-live="polite" aria-labelledby="titulo-cerca">
          <h2 id="titulo-cerca" className="text-headline-sm font-headline-sm">
            Cerca de: {punto.etiqueta}
          </h2>
          {cercanos.cargando && <Spinner texto="Revisando reportes cercanos…" />}
          {cercanos.error && <ErrorBox mensaje={cercanos.error} onReintentar={cercanos.recargar} />}
          {cercanos.data &&
            (cercanos.data.items.length === 0 ? (
              <div className="mt-3">
                <Vacio icono="check_circle" titulo="No hay reportes activos en 1 km a la redonda">
                  <p>Buen momento para circular por esta zona.</p>
                </Vacio>
              </div>
            ) : (
              <ul className="mt-3 grid gap-3 md:grid-cols-2">
                {cercanos.data.items.map((r) => (
                  <ReporteCard key={r.folio} r={r} />
                ))}
              </ul>
            ))}
        </section>
      )}
    </div>
  );
}
