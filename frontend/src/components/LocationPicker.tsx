import { useState } from "react";
import { ApiError, api } from "../api/client";
import type { Catalogos, ResultadoGeo } from "../api/types";
import { Aviso, Campo, Icono, aria, btnSecundario, inputCls } from "./ui";

export interface Ubicacion {
  lat: string;
  lng: string;
  calle: string;
  colonia_id: string;
  colonia_texto: string;
}

export const UBICACION_VACIA: Ubicacion = { lat: "", lng: "", calle: "", colonia_id: "", colonia_texto: "" };

interface Props {
  valor: Ubicacion;
  onCambiar: (u: Ubicacion) => void;
  colonias: Catalogos["colonias"];
  errores: Record<string, string>;
}

/** HU-02.1 CA1: dirección escrita o ubicación del dispositivo; los datos se pueden corregir. */
export default function LocationPicker({ valor, onCambiar, colonias, errores }: Props) {
  const [consulta, setConsulta] = useState("");
  const [resultados, setResultados] = useState<ResultadoGeo[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const aplicar = (r: ResultadoGeo) =>
    onCambiar({
      lat: r.lat.toFixed(6),
      lng: r.lng.toFixed(6),
      calle: r.calle,
      colonia_texto: r.colonia_texto,
      colonia_id: r.colonia_id ? String(r.colonia_id) : "",
    });

  const buscar = async () => {
    if (consulta.trim().length < 3) {
      setMensaje("Escribe al menos 3 caracteres de la dirección.");
      return;
    }
    setOcupado(true);
    setMensaje(null);
    setResultados([]);
    try {
      const r = await api<{ resultados: ResultadoGeo[] }>("/geo/buscar", { params: { q: consulta.trim() } });
      if (r.resultados.length === 0) setMensaje("No encontramos esa dirección en Juárez. Prueba con otra o usa tu ubicación.");
      setResultados(r.resultados);
    } catch (e) {
      setMensaje(e instanceof ApiError ? e.message : "No se pudo buscar la dirección.");
    } finally {
      setOcupado(false);
    }
  };

  const usarUbicacion = () => {
    if (!navigator.geolocation) {
      setMensaje("Tu navegador no permite obtener la ubicación. Escribe la dirección.");
      return;
    }
    setOcupado(true);
    setMensaje(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const r = await api<ResultadoGeo>("/geo/inversa", { params: { lat: latitude, lng: longitude } });
          aplicar({ ...r, lat: latitude, lng: longitude });
        } catch (e) {
          onCambiar({ ...valor, lat: latitude.toFixed(6), lng: longitude.toFixed(6) });
          setMensaje(e instanceof ApiError ? e.message : "No pudimos obtener la calle; escríbela a mano.");
        } finally {
          setOcupado(false);
        }
      },
      () => {
        setOcupado(false);
        setMensaje("No pudimos acceder a tu ubicación. Escribe la dirección.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const hayPunto = valor.lat !== "" && valor.lng !== "";

  return (
    <fieldset className="flex flex-col gap-5 rounded-2xl bg-surface-container-low p-6 shadow-xl">
      <legend className="flex items-center gap-2 rounded-lg bg-primary-container px-3 py-1 font-headline-sm text-headline-sm font-bold text-on-primary">
        <Icono nombre="pin_drop" className="text-[18px]" /> Ubicación
      </legend>

      <Campo id="busqueda-direccion" etiqueta="Buscar dirección o cruce" ayuda="Ejemplo: Av. Tecnológico y Av. de las Torres">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="busqueda-direccion"
            type="search"
            className={inputCls}
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void buscar();
              }
            }}
          />
          <button type="button" className={btnSecundario} onClick={() => void buscar()} disabled={ocupado}>
            <Icono nombre="search" /> Buscar
          </button>
          <button type="button" className={btnSecundario} onClick={usarUbicacion} disabled={ocupado}>
            <Icono nombre="my_location" /> Mi ubicación
          </button>
        </div>
      </Campo>

      {mensaje && <Aviso tipo="info">{mensaje}</Aviso>}

      {resultados.length > 0 && (
        <ul className="divide-y divide-outline-variant/30 overflow-hidden rounded-xl bg-surface-container-high" aria-label="Resultados de la búsqueda">
          {resultados.map((r) => (
            <li key={`${r.lat}-${r.lng}`}>
              <button
                type="button"
                onClick={() => {
                  aplicar(r);
                  setResultados([]);
                  setMensaje(null);
                }}
                className="flex w-full flex-col items-start px-4 py-3 text-left transition-colors hover:bg-surface-container-highest"
              >
                <span className="text-body-md text-on-surface">{r.calle}</span>
                <span className="text-body-sm text-on-surface-variant">{r.direccion}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {errores.ubicacion && <Aviso tipo="error">{errores.ubicacion}</Aviso>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="calle" etiqueta="Calle o referencia" requerido error={errores.calle}>
          <input
            id="calle"
            type="text"
            maxLength={200}
            className={inputCls}
            value={valor.calle}
            onChange={(e) => onCambiar({ ...valor, calle: e.target.value })}
            {...aria("calle", errores.calle)}
          />
        </Campo>
        <Campo
          id="colonia"
          etiqueta="Colonia"
          error={errores.colonia_id}
          ayuda={valor.colonia_texto && !valor.colonia_id ? `El mapa indicó «${valor.colonia_texto}», que no está en el catálogo.` : undefined}
        >
          <select
            id="colonia"
            className={inputCls}
            value={valor.colonia_id}
            onChange={(e) => onCambiar({ ...valor, colonia_id: e.target.value })}
            {...aria("colonia", errores.colonia_id)}
          >
            <option value="">Sin colonia / no aparece en la lista</option>
            {colonias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Campo>
      </div>

      <details open={!hayPunto} className="rounded-xl bg-surface-container-lowest p-4">
        <summary className="cursor-pointer font-label-md text-label-md text-secondary">
          {hayPunto ? `Coordenadas: ${valor.lat}, ${valor.lng}` : "Capturar coordenadas a mano"}
        </summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Campo id="lat" etiqueta="Latitud" requerido error={errores.lat}>
            <input
              id="lat"
              inputMode="decimal"
              className={inputCls}
              placeholder="31.690000"
              value={valor.lat}
              onChange={(e) => onCambiar({ ...valor, lat: e.target.value })}
              {...aria("lat", errores.lat)}
            />
          </Campo>
          <Campo id="lng" etiqueta="Longitud" requerido error={errores.lng}>
            <input
              id="lng"
              inputMode="decimal"
              className={inputCls}
              placeholder="-106.420000"
              value={valor.lng}
              onChange={(e) => onCambiar({ ...valor, lng: e.target.value })}
              {...aria("lng", errores.lng)}
            />
          </Campo>
        </div>
      </details>
    </fieldset>
  );
}
