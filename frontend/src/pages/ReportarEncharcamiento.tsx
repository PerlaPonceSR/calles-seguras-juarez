import { useState, type FormEvent } from "react";
import { ApiError, api } from "../api/client";
import type { Catalogos, Reporte } from "../api/types";
import { DuplicadosPanel, ExitoReporte, Radios, ubicacionANumeros } from "../components/Formulario";
import LocationPicker, { UBICACION_VACIA, type Ubicacion } from "../components/LocationPicker";
import { Aviso, Campo, ErrorBox, Spinner, aria, btnPrimario, inputCls } from "../components/ui";
import { NIVELES_AGUA } from "../lib/format";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

export default function ReportarEncharcamiento() {
  useDocumentTitle("Reportar un encharcamiento");
  const cat = useFetch((signal) => api<Catalogos>("/catalogos", { signal }), []);
  const [ub, setUb] = useState<Ubicacion>(UBICACION_VACIA);
  const [nivel, setNivel] = useState("");
  const [riesgo, setRiesgo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [duplicados, setDuplicados] = useState<Reporte[]>([]);
  const [creado, setCreado] = useState<Reporte | null>(null);

  const enviar = async (forzar: boolean) => {
    setGeneral(null);
    const nums = ubicacionANumeros(ub.lat, ub.lng);
    const e = { ...nums.errores };
    if (!ub.calle.trim()) e.calle = "Indica la calle o una referencia del lugar.";
    if (!nivel) e.nivel_agua = "Elige el nivel del agua.";
    if (nivel === "intransitable" && !riesgo) e.riesgo_personas = "Indica si hay vehículos varados o personas en riesgo.";
    if (descripcion.length > 500) e.descripcion = "La descripción no puede pasar de 500 caracteres.";
    setErrores(e);
    if (Object.keys(e).length > 0 || nums.lat === undefined || nums.lng === undefined) return;
    setEnviando(true);
    try {
      const r = await api<Reporte>("/reportes/encharcamientos", {
        method: "POST",
        body: {
          lat: nums.lat,
          lng: nums.lng,
          calle: ub.calle.trim(),
          colonia_id: ub.colonia_id ? Number(ub.colonia_id) : null,
          colonia_texto: ub.colonia_texto || null,
          descripcion: descripcion.trim() || null,
          nivel_agua: nivel,
          riesgo_personas: nivel === "intransitable" ? riesgo === "si" : null,
          forzar_nuevo: forzar,
        },
      });
      setCreado(r);
      setDuplicados([]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setDuplicados((err.data as { duplicados?: Reporte[] })?.duplicados ?? []);
      } else if (err instanceof ApiError) {
        setErrores(err.errores);
        setGeneral(err.status === 422 && Object.keys(err.errores).length > 0 ? null : err.message);
      } else {
        setGeneral("Ocurrió un error inesperado. Tus datos siguen aquí; inténtalo de nuevo.");
      }
    } finally {
      setEnviando(false);
    }
  };

  const reiniciar = () => {
    setCreado(null);
    setUb(UBICACION_VACIA);
    setNivel("");
    setRiesgo("");
    setDescripcion("");
    setErrores({});
  };

  if (creado) return <ExitoReporte r={creado} onOtro={reiniciar} />;
  if (cat.cargando) return <Spinner texto="Preparando el formulario…" />;
  if (cat.error || !cat.data) return <ErrorBox mensaje={cat.error ?? "No se pudo cargar el formulario."} onReintentar={cat.recargar} />;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <header>
        <h1 className="text-headline-lg font-headline-lg">Reportar un encharcamiento</h1>
        <p className="mt-1 text-on-surface-variant">Se publica de inmediato como activo y se retira solo si nadie lo confirma en 6 horas.</p>
      </header>

      {duplicados.length > 0 ? (
        <DuplicadosPanel duplicados={duplicados} enviando={enviando} onForzar={() => void enviar(true)} onCancelar={() => setDuplicados([])} />
      ) : (
        <form
          className="flex flex-col gap-6"
          noValidate
          onSubmit={(ev: FormEvent) => {
            ev.preventDefault();
            void enviar(false);
          }}
        >
          {general && <Aviso tipo="error">{general}</Aviso>}
          <LocationPicker valor={ub} onCambiar={setUb} colonias={cat.data.colonias} errores={errores} />

          <Radios
            legend="Nivel del agua"
            nombre="nivel_agua"
            requerido
            opciones={cat.data.niveles_agua.map((n) => ({ valor: n, etiqueta: NIVELES_AGUA[n] ?? n }))}
            valor={nivel}
            onCambiar={setNivel}
            error={errores.nivel_agua}
          />

          {nivel === "intransitable" && (
            <Radios
              legend="¿Hay vehículos varados o personas en riesgo?"
              nombre="riesgo_personas"
              requerido
              opciones={[
                { valor: "si", etiqueta: "Sí" },
                { valor: "no", etiqueta: "No" },
              ]}
              valor={riesgo}
              onCambiar={setRiesgo}
              error={errores.riesgo_personas}
            />
          )}

          <Campo id="descripcion" etiqueta="Descripción (opcional)" error={errores.descripcion} ayuda={`${descripcion.length} / 500 caracteres`}>
            <textarea id="descripcion" rows={4} className={inputCls} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} {...aria("descripcion", errores.descripcion)} />
          </Campo>

          <button type="submit" className={btnPrimario} disabled={enviando}>
            {enviando ? "Enviando…" : "Enviar reporte"}
          </button>
        </form>
      )}
    </div>
  );
}
