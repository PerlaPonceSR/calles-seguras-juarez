import { useState, type FormEvent } from "react";
import { ApiError, api } from "../api/client";
import type { Catalogos, Reporte } from "../api/types";
import { DuplicadosPanel, ExitoReporte, Radios, ubicacionANumeros } from "../components/Formulario";
import LocationPicker, { UBICACION_VACIA, type Ubicacion } from "../components/LocationPicker";
import { Aviso, Campo, ErrorBox, Spinner, aria, btnPrimario, inputCls } from "../components/ui";
import { CARRILES, PROFUNDIDADES, TAMANOS } from "../lib/format";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

const opciones = (m: Record<string, string>) => Object.entries(m).map(([valor, etiqueta]) => ({ valor, etiqueta }));

// HU-02.2: qué datos aplican a cada tipo de daño
const CAMPOS: Record<string, string[]> = {
  bache: ["tamano", "profundidad", "carril"],
  hundimiento: ["tamano", "profundidad", "carril"],
  grieta: ["tamano", "carril"],
  alcantarilla: ["senalizado"],
};

export default function ReportarBache() {
  useDocumentTitle("Reportar un bache");
  const cat = useFetch((signal) => api<Catalogos>("/catalogos", { signal }), []);
  const [tipo, setTipo] = useState("bache");
  const [ub, setUb] = useState<Ubicacion>(UBICACION_VACIA);
  const [tamano, setTamano] = useState("");
  const [profundidad, setProfundidad] = useState("");
  const [carril, setCarril] = useState("");
  const [senalizado, setSenalizado] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [duplicados, setDuplicados] = useState<Reporte[]>([]);
  const [creado, setCreado] = useState<Reporte | null>(null);

  const campos = CAMPOS[tipo] ?? [];

  const validar = () => {
    const nums = ubicacionANumeros(ub.lat, ub.lng);
    const e = { ...nums.errores };
    if (!ub.calle.trim()) e.calle = "Indica la calle o una referencia del lugar.";
    if (descripcion.length > 500) e.descripcion = "La descripción no puede pasar de 500 caracteres.";
    if (campos.includes("tamano") && !tamano) e.tamano = "Elige el tamaño aproximado.";
    if (campos.includes("profundidad") && !profundidad) e.profundidad = "Elige la profundidad aproximada.";
    if (campos.includes("carril") && !carril) e.carril = "Indica el carril afectado.";
    if (campos.includes("senalizado") && !senalizado) e.senalizado = "Indica si el punto está señalizado.";
    return { e, nums };
  };

  const enviar = async (forzar: boolean) => {
    setGeneral(null);
    const { e, nums } = validar();
    setErrores(e);
    if (Object.keys(e).length > 0 || nums.lat === undefined || nums.lng === undefined) return;
    setEnviando(true);
    try {
      const r = await api<Reporte>("/reportes/baches", {
        method: "POST",
        body: {
          tipo_dano: tipo,
          lat: nums.lat,
          lng: nums.lng,
          calle: ub.calle.trim(),
          colonia_id: ub.colonia_id ? Number(ub.colonia_id) : null,
          colonia_texto: ub.colonia_texto || null,
          descripcion: descripcion.trim() || null,
          tamano: campos.includes("tamano") ? tamano : null,
          profundidad: campos.includes("profundidad") ? profundidad : null,
          carril: campos.includes("carril") ? carril : null,
          senalizado: campos.includes("senalizado") ? senalizado === "si" : null,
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
        // CA4: si falla la conexión o el servidor, el formulario conserva lo capturado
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
    setTamano("");
    setProfundidad("");
    setCarril("");
    setSenalizado("");
    setDescripcion("");
    setErrores({});
  };

  if (creado) return <ExitoReporte r={creado} onOtro={reiniciar} />;
  if (cat.cargando) return <Spinner texto="Preparando el formulario…" />;
  if (cat.error || !cat.data) return <ErrorBox mensaje={cat.error ?? "No se pudo cargar el formulario."} onReintentar={cat.recargar} />;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <header>
        <h1 className="text-headline-lg font-headline-lg">Reportar un bache</h1>
        <p className="mt-1 text-on-surface-variant">Te toma menos de dos minutos. Los campos con * son obligatorios.</p>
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

          <Campo id="tipo" etiqueta="Tipo de daño" requerido error={errores.tipo_dano}>
            <select id="tipo" className={inputCls} value={tipo} onChange={(e) => setTipo(e.target.value)} {...aria("tipo", errores.tipo_dano)}>
              {cat.data.tipos_dano.map((t) => (
                <option key={t.clave} value={t.clave}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </Campo>

          <LocationPicker valor={ub} onCambiar={setUb} colonias={cat.data.colonias} errores={errores} />

          {campos.includes("tamano") && <Radios legend="Tamaño aproximado" nombre="tamano" requerido opciones={opciones(TAMANOS)} valor={tamano} onCambiar={setTamano} error={errores.tamano} />}
          {campos.includes("profundidad") && (
            <Radios legend="Profundidad aproximada" nombre="profundidad" requerido opciones={opciones(PROFUNDIDADES)} valor={profundidad} onCambiar={setProfundidad} error={errores.profundidad} />
          )}
          {campos.includes("carril") && <Radios legend="Carril afectado" nombre="carril" requerido opciones={opciones(CARRILES)} valor={carril} onCambiar={setCarril} error={errores.carril} />}
          {campos.includes("senalizado") && (
            <>
              <Aviso tipo="info">Una alcantarilla sin tapa se marca con severidad Alta automáticamente.</Aviso>
              <Radios
                legend="¿El punto está señalizado?"
                nombre="senalizado"
                requerido
                opciones={[
                  { valor: "si", etiqueta: "Sí, está señalizado" },
                  { valor: "no", etiqueta: "No está señalizado" },
                ]}
                valor={senalizado}
                onCambiar={setSenalizado}
                error={errores.senalizado}
              />
            </>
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
