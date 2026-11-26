import { useState } from "react";
import { ApiError, api } from "../api/client";
import type { Pagina, Usuario } from "../api/types";
import { Aviso, Campo, ErrorBox, Spinner, Vacio, aria, btnPeligro, btnPrimario, inputCls, tarjeta } from "../components/ui";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useFetch } from "../lib/useFetch";

interface Cuadrilla {
  id: number;
  nombre: string;
  activa: boolean;
  enlace: string | null;
  pendientes: number;
}

export default function AdminCuadrillas() {
  useDocumentTitle("Cuadrillas");
  const lista = useFetch((signal) => api<Cuadrilla[]>("/admin/cuadrillas", { signal }), []);
  const enlaces = useFetch((signal) => api<Pagina<Usuario>>("/admin/usuarios", { params: { rol: "enlace" }, signal }), []);
  const [nombre, setNombre] = useState("");
  const [enlace, setEnlace] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);

  const crear = async () => {
    if (!nombre.trim()) return setErrores({ nombre: "Escribe el nombre de la cuadrilla." });
    setErrores({});
    try {
      await api("/admin/cuadrillas", { method: "POST", body: { nombre, enlace_id: enlace ? Number(enlace) : null } });
      setNombre("");
      setEnlace("");
      setMsg({ tipo: "exito", texto: "Cuadrilla creada." });
      lista.recargar();
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.errores).length) setErrores(e.errores);
      else setMsg({ tipo: "error", texto: e instanceof ApiError ? e.message : "Ocurrió un error inesperado." });
    }
  };

  const eliminar = async (c: Cuadrilla) => {
    try {
      const r = await api<{ mensaje: string }>(`/admin/cuadrillas/${c.id}`, { method: "DELETE" });
      setMsg({ tipo: "exito", texto: r.mensaje });
      lista.recargar();
    } catch (e) {
      setMsg({ tipo: "error", texto: e instanceof ApiError ? e.message : "Ocurrió un error inesperado." });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-headline-lg font-headline-lg">Cuadrillas</h1>
        <p className="mt-1 text-on-surface-variant">Grupos que reparan baches. Un bache validado se programa asignándole cuadrilla y fecha.</p>
      </header>
      {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}

      <form
        className={`${tarjeta} grid gap-3 sm:grid-cols-3 sm:items-end`}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void crear();
        }}
      >
        <Campo id="c-nombre" etiqueta="Nombre de la cuadrilla" requerido error={errores.nombre}>
          <input id="c-nombre" className={inputCls} maxLength={100} value={nombre} onChange={(e) => setNombre(e.target.value)} {...aria("c-nombre", errores.nombre)} />
        </Campo>
        <Campo id="c-enlace" etiqueta="Enlace municipal (opcional)" error={errores.enlace_id}>
          <select id="c-enlace" className={inputCls} value={enlace} onChange={(e) => setEnlace(e.target.value)}>
            <option value="">Sin enlace asignado</option>
            {enlaces.data?.items.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <button type="submit" className={btnPrimario}>
          Crear cuadrilla
        </button>
      </form>

      {lista.cargando && <Spinner texto="Cargando cuadrillas…" />}
      {lista.error && <ErrorBox mensaje={lista.error} onReintentar={lista.recargar} />}
      {lista.data &&
        (lista.data.length === 0 ? (
          <Vacio icono="engineering" titulo="Todavía no hay cuadrillas" />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {lista.data.map((c) => (
              <li key={c.id} className={`${tarjeta} flex items-start justify-between gap-3`}>
                <div>
                  <p className="font-label-md text-label-md">
                    {c.nombre} {!c.activa && <span className="text-on-surface-variant">(desactivada)</span>}
                  </p>
                  <p className="text-body-sm text-on-surface-variant">Enlace: {c.enlace ?? "sin asignar"}</p>
                  <p className="text-body-sm text-on-surface-variant">Baches pendientes: {c.pendientes}</p>
                </div>
                <button type="button" className={btnPeligro} onClick={() => void eliminar(c)}>
                  Eliminar
                </button>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
