import { useEffect, useRef, type ReactNode } from "react";
import { ICONO_ESTADO } from "../lib/format";

export const inputCls =
  "w-full rounded-lg border border-outline-variant bg-surface-container-high px-3 py-2 text-body-md text-on-surface " +
  "placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60";
export const btnPrimario =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-primary-container px-5 py-2.5 font-label-md text-label-md " +
  "text-on-primary transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60";
export const btnSecundario =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-outline-variant px-4 py-2 font-label-md " +
  "text-label-md text-on-surface transition hover:bg-surface-container-high disabled:cursor-not-allowed disabled:opacity-60";
export const btnPeligro =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-error px-4 py-2 font-label-md text-label-md " +
  "text-error transition hover:bg-error-container hover:text-on-error-container disabled:opacity-60";
export const tarjeta = "rounded-xl border border-outline-variant bg-surface-container-low p-5";

export function Icono({ nombre, className = "" }: { nombre: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {nombre}
    </span>
  );
}

export function Spinner({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-on-surface-variant" role="status" aria-live="polite">
      <Icono nombre="progress_activity" className="animate-spin" />
      <span>{texto}</span>
    </div>
  );
}

export function ErrorBox({ mensaje, onReintentar }: { mensaje: string; onReintentar?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-error bg-error-container/30 p-4 text-on-surface">
      <Icono nombre="error" className="text-error" />
      <span className="flex-1">{mensaje}</span>
      {onReintentar && (
        <button type="button" onClick={onReintentar} className={btnSecundario}>
          Reintentar
        </button>
      )}
    </div>
  );
}

export function Aviso({ tipo = "info", children }: { tipo?: "info" | "exito" | "error"; children: ReactNode }) {
  const color =
    tipo === "exito" ? "border-secondary text-on-surface" : tipo === "error" ? "border-error text-on-surface" : "border-outline text-on-surface";
  const icono = tipo === "exito" ? "check_circle" : tipo === "error" ? "error" : "info";
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={`flex items-start gap-3 rounded-lg border bg-surface-container p-4 ${color}`}>
      <Icono nombre={icono} className={tipo === "error" ? "text-error" : "text-secondary"} />
      <div className="flex-1">{children}</div>
    </div>
  );
}

export function Vacio({ icono = "inbox", titulo, children }: { icono?: string; titulo: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-outline-variant px-6 py-12 text-center">
      <Icono nombre={icono} className="text-[40px] text-outline" />
      <h2 className="text-headline-sm font-headline-sm">{titulo}</h2>
      {children && <div className="text-on-surface-variant">{children}</div>}
    </div>
  );
}

export function Campo({
  id,
  etiqueta,
  error,
  ayuda,
  requerido,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  requerido?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-label-md text-label-md text-on-surface">
        {etiqueta}
        {requerido && (
          <span aria-hidden="true" className="text-error">
            {" "}
            *
          </span>
        )}
      </label>
      {children}
      {ayuda && !error && (
        <p id={`${id}-ayuda`} className="text-body-sm text-on-surface-variant">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="flex items-center gap-1 text-body-sm text-error">
          <Icono nombre="error" className="text-[16px]" />
          {error}
        </p>
      )}
    </div>
  );
}

export const aria = (id: string, error?: string) => ({
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-error` : undefined,
});

const COLOR_ESTADO: Record<string, string> = {
  Recibido: "bg-surface-container-highest text-on-surface",
  Validado: "bg-secondary-container text-on-secondary-container",
  Programado: "bg-tertiary-container text-tertiary",
  "En reparación": "bg-tertiary-container text-tertiary",
  Reparado: "bg-primary-container text-on-primary",
  Rechazado: "bg-error-container text-on-error-container",
  Activo: "bg-secondary-container text-on-secondary-container",
  Histórico: "bg-surface-container-highest text-on-surface-variant",
};

export function Insignia({ estado }: { estado: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-body-sm font-semibold ${COLOR_ESTADO[estado] ?? "bg-surface-container-high"}`}>
      <Icono nombre={ICONO_ESTADO[estado] ?? "label"} className="text-[16px]" />
      {estado}
    </span>
  );
}

export function Pagination({ pagina, total, tam, onCambiar }: { pagina: number; total: number; tam: number; onCambiar: (p: number) => void }) {
  const paginas = Math.max(1, Math.ceil(total / tam));
  if (total <= tam) return null;
  return (
    <nav aria-label="Paginación" className="mt-4 flex items-center justify-between gap-3">
      <button type="button" className={btnSecundario} disabled={pagina <= 1} onClick={() => onCambiar(pagina - 1)}>
        <Icono nombre="chevron_left" /> Anterior
      </button>
      <span className="text-body-md text-on-surface-variant">
        Página {pagina} de {paginas}
      </span>
      <button type="button" className={btnSecundario} disabled={pagina >= paginas} onClick={() => onCambiar(pagina + 1)}>
        Siguiente <Icono nombre="chevron_right" />
      </button>
    </nav>
  );
}

export function Modal({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [onCerrar]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-surface-container-lowest/80 p-3 backdrop-blur-sm sm:items-center">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-titulo"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-outline-variant bg-surface-container p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id="modal-titulo" className="text-headline-md font-headline-md">
            {titulo}
          </h2>
          <button type="button" onClick={onCerrar} className="rounded p-1 text-on-surface-variant hover:bg-surface-container-high" aria-label="Cerrar">
            <Icono nombre="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
