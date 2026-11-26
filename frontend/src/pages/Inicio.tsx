import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Pagina, Reporte } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { ErrorBox, Icono, Spinner, TituloSeccion, Vacio, btnPrimario, btnSecundario } from "../components/ui";
import ReporteCard from "../components/ReporteCard";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

interface ClimaDia {
  fecha: string;
  diaSemana: string;
  max: number;
  min: number;
  probLluvia: number;
  codigo: number;
}

interface DatosClima {
  temperatura: number;
  descripcion: string;
  icono: string;
  riesgo: "RIESGO BAJO" | "RIESGO MODERADO" | "RIESGO ALTO";
  prioridad: "BAJA" | "MODERADA" | "ALTA";
  probLluvia12h: number;
  dias: ClimaDia[];
}

function interpretarCodigoWMO(code: number): { texto: string; icono: string } {
  if (code === 0) return { texto: "Despejado", icono: "sunny" };
  if (code <= 3) return { texto: "Parcialmente nublado", icono: "partly_cloudy_day" };
  if (code <= 48) return { texto: "Neblina", icono: "foggy" };
  if (code <= 57) return { texto: "Llovizna", icono: "rainy" };
  if (code <= 67) return { texto: "Lluvia Ligera", icono: "rainy" };
  if (code <= 77) return { texto: "Aguanieve / Nieve", icono: "weather_snowy" };
  if (code <= 82) return { texto: "Chubascos", icono: "rainy" };
  return { texto: "Tormenta eléctrica", icono: "thunderstorm" };
}

function NumeroAnimado({ valor }: { valor: number }) {
  const [actual, setActual] = useState(0);

  useEffect(() => {
    if (valor === 0) {
      setActual(0);
      return;
    }
    const duracion = 700;
    const inicio = performance.now();
    let frameId: number;

    const animar = (ahora: number) => {
      const progreso = Math.min((ahora - inicio) / duracion, 1);
      const suavizado = 1 - Math.pow(1 - progreso, 3);
      setActual(Math.round(suavizado * valor));
      if (progreso < 1) frameId = requestAnimationFrame(animar);
    };

    frameId = requestAnimationFrame(animar);
    return () => cancelAnimationFrame(frameId);
  }, [valor]);

  return <>{actual}</>;
}

export default function Inicio() {
  useDocumentTitle("Inicio");
  const { user } = useAuth();

  // Estado del desplegable del clima (por clic)
  const [climaAbierto, setClimaAbierto] = useState(false);
  const climaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!climaAbierto) return;

    const manejarClicFuera = (e: MouseEvent | TouchEvent) => {
      if (climaRef.current && !climaRef.current.contains(e.target as Node)) {
        setClimaAbierto(false);
      }
    };
    const manejarEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setClimaAbierto(false);
    };

    document.addEventListener("mousedown", manejarClicFuera);
    document.addEventListener("touchstart", manejarClicFuera);
    document.addEventListener("keydown", manejarEscape);
    return () => {
      document.removeEventListener("mousedown", manejarClicFuera);
      document.removeEventListener("touchstart", manejarClicFuera);
      document.removeEventListener("keydown", manejarEscape);
    };
  }, [climaAbierto]);

  // Reloj en tiempo real (Ciudad Juárez)
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const horaFormateada = ahora.toLocaleTimeString("es-MX", {
    timeZone: "America/Ciudad_Juarez",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  const fechaFormateada = ahora.toLocaleDateString("es-MX", {
    timeZone: "America/Ciudad_Juarez",
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  // Reportes activos
  const { data, cargando, error, recargar } = useFetch(async (signal) => {
    const [recientes, baches, enc] = await Promise.all([
      api<Pagina<Reporte>>("/reportes", { params: { solo_activos: true, tam: 6 }, signal }),
      api<Pagina<Reporte>>("/reportes", { params: { solo_activos: true, categoria: "bache", tam: 1 }, signal }),
      api<Pagina<Reporte>>("/reportes", { params: { solo_activos: true, categoria: "encharcamiento", tam: 1 }, signal }),
    ]);
    return { recientes: recientes.items, baches: baches.total, enc: enc.total };
  }, []);

  // Clima en tiempo real de Ciudad Juárez (Open-Meteo)
  const [clima, setClima] = useState<DatosClima>({
    temperatura: 18,
    descripcion: "Lluvia Ligera",
    icono: "rainy",
    riesgo: "RIESGO MODERADO",
    prioridad: "ALTA",
    probLluvia12h: 70,
    dias: [],
  });

  useEffect(() => {
    const controller = new AbortController();

    async function cargarClima() {
      try {
        const url =
          "https://api.open-meteo.com/v1/forecast?latitude=31.6904&longitude=-106.4245" +
          "&current=temperature_2m,weather_code" +
          "&hourly=precipitation_probability" +
          "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
          "&timezone=America%2FCiudad_Juarez&forecast_days=5";

        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const json = await res.json();

        const tempActual = Math.round(json.current?.temperature_2m ?? 18);
        const codeActual = json.current?.weather_code ?? 61;
        const { texto, icono } = interpretarCodigoWMO(codeActual);

        const probs12h: number[] = (json.hourly?.precipitation_probability ?? []).slice(0, 12);
        const probMax12h = probs12h.length > 0 ? Math.max(...probs12h) : 0;

        let riesgo: DatosClima["riesgo"] = "RIESGO BAJO";
        let prioridad: DatosClima["prioridad"] = "BAJA";
        if (probMax12h >= 60) {
          riesgo = "RIESGO ALTO";
          prioridad = "ALTA";
        } else if (probMax12h >= 25) {
          riesgo = "RIESGO MODERADO";
          prioridad = "MODERADA";
        }

        const dias: ClimaDia[] = (json.daily?.time ?? []).map((fechaStr: string, i: number) => {
          const d = new Date(`${fechaStr}T12:00:00`);
          const diaSemana =
            i === 0
              ? "Hoy"
              : d.toLocaleDateString("es-MX", { weekday: "short" }).replace(".", "");
          return {
            fecha: fechaStr,
            diaSemana,
            max: Math.round(json.daily.temperature_2m_max[i]),
            min: Math.round(json.daily.temperature_2m_min[i]),
            probLluvia: json.daily.precipitation_probability_max[i] ?? 0,
            codigo: json.daily.weather_code[i] ?? 0,
          };
        });

        setClima({
          temperatura: tempActual,
          descripcion: texto,
          icono,
          riesgo,
          prioridad,
          probLluvia12h: probMax12h,
          dias,
        });
      } catch {
        // Mantiene valores por defecto si no hay conexión
      }
    }

    cargarClima();
    const intervalo = setInterval(cargarClima, 10 * 60 * 1000);
    return () => {
      controller.abort();
      clearInterval(intervalo);
    };
  }, []);

  return (
    <div className="flex w-full min-w-0 flex-col gap-6 sm:gap-8">
      {/* Keyframes de animación encapsulados */}
      <style>{`
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes floatIcon {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-3px); }
        }
        @keyframes radarRing {
          0% { transform: scale(0.95); opacity: 0.7; }
          70% { transform: scale(1.45); opacity: 0; }
          100% { transform: scale(1.45); opacity: 0; }
        }
        .anim-inicio-0 { animation: fadeSlideUp 0.55s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .anim-inicio-1 { animation: fadeSlideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.08s both; }
        .anim-inicio-2 { animation: fadeSlideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.16s both; }
        .anim-inicio-3 { animation: fadeSlideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.24s both; }
        .anim-inicio-4 { animation: fadeSlideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.32s both; }
        .anim-clima-icon { animation: floatIcon 3s ease-in-out infinite; }
        .anim-radar-ring { animation: radarRing 2.4s cubic-bezier(0, 0, 0.2, 1) infinite; }
      `}</style>

      {/* Barra superior con píldora de clima y pronóstico desplegable al dar clic */}
      <div className="anim-inicio-0 relative z-30 flex items-center justify-between gap-4">
        <div ref={climaRef} className="relative w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setClimaAbierto((abierto) => !abierto)}
            aria-expanded={climaAbierto}
            aria-controls="panel-pronostico-clima"
            className="flex w-full items-center justify-between gap-2.5 rounded-2xl border border-outline-variant/30 bg-tertiary-container px-3.5 py-2.5 text-left shadow-card transition-all duration-300 hover:border-secondary/70 hover:shadow-lg active:scale-[0.99] sm:inline-flex sm:w-auto sm:rounded-full sm:px-4 sm:py-2"
          >
            <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
              <Icono nombre={clima.icono} className="anim-clima-icon shrink-0 text-[20px] text-secondary" />
              <span className="truncate font-inter text-[13px] font-medium text-secondary-fixed sm:text-[14px]">
                {clima.descripcion} · {clima.temperatura}°C
              </span>
              <span className="hidden h-3.5 w-px bg-outline-variant/30 sm:inline-block" aria-hidden="true" />
              <span
                className={`font-label-gold-tag text-[10px] font-bold uppercase tracking-wider transition-colors sm:text-[11px] ${
                  clima.riesgo === "RIESGO ALTO"
                    ? "text-error"
                    : clima.riesgo === "RIESGO MODERADO"
                      ? "text-amber-300"
                      : "text-secondary"
                }`}
              >
                {clima.riesgo}
              </span>
            </div>
            <Icono
              nombre="expand_more"
              className={`shrink-0 text-[18px] text-on-surface-variant transition-transform duration-300 ${
                climaAbierto ? "rotate-180 text-secondary" : ""
              }`}
            />
          </button>

          {/* Pantalla emergente al hacer clic con el clima de los próximos días */}
          <div
            id="panel-pronostico-clima"
            role="region"
            aria-label="Pronóstico extendido en Ciudad Juárez"
            className={`absolute left-0 right-0 top-full z-30 mt-2 origin-top rounded-2xl border border-outline-variant/25 bg-surface-container-lowest p-4 shadow-2xl transition-all duration-300 ease-out sm:right-auto sm:w-80 sm:origin-top-left ${
              climaAbierto
                ? "pointer-events-auto visible translate-y-0 scale-100 opacity-100"
                : "pointer-events-none invisible -translate-y-2 scale-95 opacity-0"
            }`}
          >
            <div className="mb-3 flex items-center justify-between border-b border-outline-variant/20 pb-2">
              <div>
                <p className="font-jakarta text-[13px] font-bold text-on-surface">Pronóstico · Cd. Juárez</p>
                <p className="font-inter text-[11px] text-on-surface-variant">Próximos 5 días en tiempo real</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary/15 px-2 py-0.5 font-jakarta text-[10px] font-bold text-secondary">
                <span className="h-1.5 w-1.5 animate-ping rounded-full bg-secondary" />
                EN VIVO
              </span>
            </div>

            {clima.dias.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {clima.dias.map((d, idx) => {
                  const info = interpretarCodigoWMO(d.codigo);
                  return (
                    <li
                      key={d.fecha}
                      style={{ transitionDelay: climaAbierto ? `${idx * 45}ms` : "0ms" }}
                      className={`flex items-center justify-between rounded-lg bg-surface-container/60 px-2.5 py-2 text-[13px] transition-all duration-300 hover:bg-surface-container ${
                        climaAbierto ? "translate-x-0 opacity-100" : "translate-x-1 opacity-0"
                      }`}
                    >
                      <span className="w-16 font-jakarta font-semibold capitalize text-on-surface">{d.diaSemana}</span>
                      <div className="flex items-center gap-1.5 text-on-surface-variant">
                        <Icono nombre={info.icono} className="text-[17px] text-secondary" />
                        <span className="text-[11px] font-medium text-sky-400">{d.probLluvia}%</span>
                      </div>
                      <div className="font-jakarta text-[12px] font-semibold">
                        <span className="text-on-surface">{d.max}°</span>
                        <span className="mx-1 text-outline">/</span>
                        <span className="text-on-surface-variant">{d.min}°</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="py-2 text-center font-inter text-[12px] text-on-surface-variant">
                Sincronizando pronóstico extendido…
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Fila Principal: Héroe (izq) + Alerta Hidrometeorológica en tiempo real (der) */}
      <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-12">
        {/* Héroe (inicio.html): tarjeta con textura cartográfica */}
        <section
          aria-labelledby="titulo-inicio"
          className="anim-inicio-1 relative flex flex-col justify-between overflow-hidden rounded-[14px] bg-tertiary-container p-5 shadow-card transition-shadow duration-300 hover:shadow-xl sm:p-8 lg:col-span-7 lg:p-10"
        >
          <div className="textura-puntos pointer-events-none absolute inset-0 opacity-[0.06]" aria-hidden="true" />
          <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 animate-pulse rounded-full bg-secondary/10 blur-3xl" aria-hidden="true" />
          <div className="relative z-10 flex flex-col gap-4 sm:gap-5">
            <span className="inline-flex items-center gap-2 self-start rounded-full bg-surface-container-high px-3 py-1 font-label-gold-tag text-[11px] uppercase tracking-widest text-secondary sm:text-label-gold-tag">
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-secondary opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-secondary" />
              </span>
              Ciudad Juárez, Chihuahua
            </span>
            <h1
              id="titulo-inicio"
              className="max-w-3xl font-headline-xl text-[26px] leading-tight tracking-tight text-secondary-fixed sm:text-headline-xl"
            >
              Baches y encharcamientos, a la vista de todos
            </h1>
            <p className="max-w-2xl font-body-lg text-[15px] leading-relaxed text-on-surface-variant sm:text-body-lg">
              Consulta qué calles conviene evitar antes de salir y reporta lo que encuentres en tu camino. Los reportes se validan, se les da
              seguimiento y no se repiten.
            </p>
            <div className="mt-2 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3">
              <Link
                to="/zona"
                className={`${btnPrimario} w-full justify-center transition-transform duration-200 hover:-translate-y-0.5 active:scale-95 sm:w-auto`}
              >
                <Icono nombre="travel_explore" /> ¿Cómo está mi zona?
              </Link>
              <Link
                to="/consultas"
                className={`${btnSecundario} w-full justify-center transition-transform duration-200 hover:-translate-y-0.5 active:scale-95 sm:w-auto`}
              >
                <Icono nombre="list_alt" /> Consultar reportes
              </Link>
              {(!user || user.rol !== "enlace") && (
                <Link
                  to="/reportar/bache"
                  className={`${btnSecundario} w-full justify-center transition-transform duration-200 hover:-translate-y-0.5 active:scale-95 sm:w-auto`}
                >
                  <Icono nombre="add_circle" /> Reportar un daño
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Tarjeta de Alerta Hidrometeorológica en tiempo real + Hora en vivo */}
        <section
          aria-labelledby="titulo-alerta-hidro"
          className="anim-inicio-2 flex flex-col justify-between rounded-[14px] border border-outline-variant/20 bg-tertiary-container p-5 shadow-card transition-all duration-300 hover:border-secondary/40 hover:shadow-xl sm:p-6 lg:col-span-5"
        >
          <div>
            {/* Encabezado */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary/10">
                  <span className="anim-radar-ring absolute inset-0 rounded-lg border border-secondary/50" aria-hidden="true" />
                  <Icono nombre="rainy" className="text-[20px] text-secondary" />
                </div>
                <h2
                  id="titulo-alerta-hidro"
                  className="font-label-gold-tag text-[10px] font-bold uppercase leading-tight tracking-widest text-secondary-fixed sm:text-[11px]"
                >
                  Alerta
                  <br />
                  Hidrometeorológica
                </h2>
              </div>
              <span
                className={`shrink-0 text-right font-label-gold-tag text-[10px] font-bold uppercase leading-tight tracking-wider sm:text-[11px] ${
                  clima.prioridad === "ALTA"
                    ? "text-error"
                    : clima.prioridad === "MODERADA"
                      ? "text-amber-300"
                      : "text-secondary"
                }`}
              >
                Prioridad
                <br />
                {clima.prioridad}
              </span>
            </div>

            {/* Porcentaje principal animado */}
            <div className="mt-5 flex flex-wrap items-baseline gap-3">
              <span className="font-numeric-metric text-[42px] font-bold leading-none text-secondary-fixed sm:text-[52px]">
                <NumeroAnimado valor={clima.probLluvia12h} />%
              </span>
              <div className="font-inter text-[13px] leading-snug text-on-surface-variant">
                <p className="font-semibold text-secondary-fixed">Lluvia esperada</p>
                <p>Próximas 12 horas en Juárez</p>
              </div>
            </div>

            {/* Descripción */}
            <p className="mt-4 font-inter text-[13px] leading-relaxed text-on-surface-variant">
              Contingencia activa de escurrimientos pluviales en cuenca Sierra de Juárez, pasos a desnivel de Zona Pronaf y colectores
              colapsados del Centro Histórico.
            </p>

            {/* Vías críticas */}
            <div className="mt-5 flex flex-col gap-2 border-t border-outline-variant/20 pt-4 font-inter text-[12px] sm:text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-surface-container-high/40">
                <span className="text-on-surface-variant">Zona Pronaf &amp; San Lorenzo</span>
                <span className="font-semibold text-secondary-fixed">Vías críticas</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-surface-container-high/40">
                <span className="text-on-surface-variant">Paso a Desnivel Insurgentes</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />
                  Precaución (+35 cm)
                </span>
              </div>
            </div>
          </div>

          {/* Reloj en tiempo real */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline-variant/25 bg-surface-container-high/60 px-3.5 py-2.5 transition-colors hover:border-secondary/40 sm:px-4">
            <div className="flex items-center gap-2 text-on-surface-variant">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-secondary opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-secondary" />
              </span>
              <span className="font-jakarta text-[12px] font-medium capitalize">{fechaFormateada}</span>
            </div>
            <time
              dateTime={ahora.toISOString()}
              className="font-numeric-metric text-[14px] font-bold tracking-wider text-secondary-fixed sm:text-[15px]"
            >
              {horaFormateada}
            </time>
          </div>
        </section>
      </div>

      {/* Métricas en vivo (bajadas debajo del bloque principal) */}
      <section aria-labelledby="titulo-resumen" className="anim-inicio-3">
        <h2 id="titulo-resumen" className="sr-only">
          Ahora mismo en la ciudad
        </h2>
        {cargando && <Spinner texto="Cargando reportes…" />}
        {error && <ErrorBox mensaje={error} onReintentar={recargar} />}
        {data && (
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
            <div className="group flex flex-col justify-between rounded-[14px] border border-transparent bg-tertiary-container p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-secondary/40 hover:shadow-xl sm:p-6">
              <dt className="flex items-center gap-2 font-label-gold-tag text-[11px] uppercase tracking-widest text-secondary sm:text-label-gold-tag">
                <Icono nombre="report" className="text-[18px] transition-transform duration-300 group-hover:scale-110" /> Baches abiertos
              </dt>
              <dd className="mt-3 font-numeric-metric text-[40px] font-bold leading-none text-secondary-fixed sm:text-[52px]">
                <NumeroAnimado valor={data.baches} />
              </dd>
            </div>
            <div className="group flex flex-col justify-between rounded-[14px] border border-transparent bg-tertiary-container p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-secondary/40 hover:shadow-xl sm:p-6">
              <dt className="flex items-center gap-2 font-label-gold-tag text-[11px] uppercase tracking-widest text-secondary sm:text-label-gold-tag">
                <Icono nombre="water_drop" className="text-[18px] transition-transform duration-300 group-hover:scale-110" /> Encharcamientos activos
              </dt>
              <dd className="mt-3 font-numeric-metric text-[40px] font-bold leading-none text-secondary-fixed sm:text-[52px]">
                <NumeroAnimado valor={data.enc} />
              </dd>
            </div>
          </dl>
        )}
      </section>

      {/* Últimos reportes activos */}
      {data && (
        <section aria-labelledby="titulo-recientes" className="anim-inicio-4 flex flex-col gap-5">
          <TituloSeccion id="titulo-recientes" titulo="Últimos reportes activos" descripcion="Lo más reciente reportado por la ciudadanía." />
          {data.recientes.length === 0 ? (
            <Vacio titulo="Todavía no hay reportes activos">
              <p>Sé la primera persona en reportar un daño.</p>
            </Vacio>
          ) : (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {data.recientes.map((r) => (
                <ReporteCard key={r.folio} r={r} />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}