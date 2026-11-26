import { useEffect, useRef, type ReactNode } from "react";
import { ICONO_ESTADO } from "../lib/format";

/* ------------------------------------------------------------------ estilos del diseño */
export const inputCls =
  "w-full rounded-xl bg-surface-container-high px-4 py-3 font-body-md text-body-md text-secondary-fixed " +
  "placeholder:text-outline transition-all focus:outline-none focus:ring-1 focus:ring-secondary focus:shadow-glow " +
  "aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-error disabled:opacity-60";
export const btnPrimario =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-primary-container px-5 py-3 font-label-md text-label-md " +
  "text-on-primary shadow-glow transition-all hover:bg-primary-container/85 hover:shadow-glow-strong active:scale-95 " +
  "disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100";
export const btnSecundario =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-transparent px-4 py-2.5 font-label-md text-label-md " +
  "text-secondary shadow-outline transition-all hover:bg-surface-container-high hover:text-secondary-fixed hover:shadow-glow " +
  "active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100";
export const btnPeligro =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-transparent px-4 py-2.5 font-label-md text-label-md " +
  "text-error shadow-[0_0_0_1px_rgba(255,180,171,0.45)] transition-all hover:bg-error-container/40 " +
  "hover:text-on-error-container active:scale-95 disabled:opacity-60";
export const tarjeta = "rounded-[14px] bg-tertiary-container p-5 shadow-card sm:p-6";

/* Tablas (mis-reportes.html del diseño) */
export const thCls = "px-4 py-3.5 font-label-gold-tag text-label-gold-tag uppercase tracking-[0.14em] text-secondary";
export const theadCls = "border-b border-outline-variant/30 bg-surface-container-low/90";
export const tbodyCls = "divide-y divide-outline-variant/20 font-body-sm text-body-sm";
export const trCls = "transition-colors hover:bg-primary-container/10";
export const tdCls = "px-4 py-4";
export const tablaWrapCls = "overflow-x-auto rounded-[14px] bg-tertiary-container shadow-card";

export function Icono({ nombre, className = "" }: { nombre: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {nombre}
    </span>
  );
}

/** Encabezado de página: etiqueta con punto pulsante, título y acciones (reportar-bache.html). */
export function PageHeader({
  etiqueta,
  titulo,
  descripcion,
  acciones,
  idTitulo,
}: {
  etiqueta?: string;
  idTitulo?: string;
  titulo: string;
  descripcion?: ReactNode;
  acciones?: ReactNode;
}) {
  return (
    <header className="flex flex-col justify-between gap-6 rounded-2xl bg-surface-container-low/60 p-6 shadow-xl lg:flex-row lg:items-end">
      <div className="flex flex-col gap-2">
        {etiqueta && (
          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-surface-container-high px-3 py-1 font-label-gold-tag text-label-gold-tag uppercase tracking-widest text-secondary">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-secondary" aria-hidden="true" />
            {etiqueta}
          </span>
        )}
        <h1 id={idTitulo} className="mt-1 font-headline-xl text-headline-xl-mobile tracking-tight text-secondary-fixed sm:text-headline-xl">{titulo}</h1>
        {descripcion && <p className="max-w-2xl font-body-md text-body-md text-on-surface-variant">{descripcion}</p>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </header>
  );
}

/** Título de sección con barra de acento (inicio.html). */
export function TituloSeccion({ id, titulo, descripcion, acciones }: { id?: string; titulo: string; descripcion?: string; acciones?: ReactNode }) {
  return (
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div className="flex items-center gap-3">
        <div className="h-6 w-2.5 rounded-sm bg-primary-container" aria-hidden="true" />
        <div>
          <h2 id={id} className="font-headline-md text-headline-md tracking-tight text-on-surface">
            {titulo}
          </h2>
          {descripcion && <p className="font-body-sm text-body-sm text-on-surface-variant">{descripcion}</p>}
        </div>
      </div>
      {acciones}
    </div>
  );
}

export function Spinner({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-secondary" role="status" aria-live="polite">
      <Icono nombre="progress_activity" className="animate-spin" />
      <span className="font-label-md text-label-md text-on-surface-variant">{texto}</span>
    </div>
  );
}

export function ErrorBox({ mensaje, onReintentar }: { mensaje: string; onReintentar?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-[14px] bg-error-container/30 p-4 text-on-surface shadow-[0_0_0_1px_rgba(255,180,171,0.45)]"
    >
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
  const borde =
    tipo === "exito"
      ? "shadow-[0_0_0_1px_rgba(163,205,220,0.45),0_0_15px_rgba(163,205,220,0.15)]"
      : tipo === "error"
        ? "shadow-[0_0_0_1px_rgba(255,180,171,0.45)]"
        : "shadow-outline";
  const icono = tipo === "exito" ? "check_circle" : tipo === "error" ? "error" : "info";
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={`flex items-start gap-3 rounded-[14px] bg-surface-container-low p-4 text-on-surface ${borde}`}>
      <Icono nombre={icono} className={tipo === "error" ? "text-error" : "text-secondary"} />
      <div className="flex-1 font-body-md text-body-md">{children}</div>
    </div>
  );
}

export function Vacio({ icono = "inbox", titulo, children }: { icono?: string; titulo: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[14px] border border-dashed border-outline-variant/60 bg-tertiary-container/40 px-6 py-12 text-center">
      <Icono nombre={icono} className="text-[40px] text-secondary" />
      <h2 className="font-headline-sm text-headline-sm text-on-surface">{titulo}</h2>
      {children && <div className="font-body-md text-body-md text-on-surface-variant">{children}</div>}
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
    <div className="flex flex-col gap-1.5">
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
        <p id={`${id}-ayuda`} className="font-body-sm text-body-sm text-on-surface-variant">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="flex items-center gap-1 font-body-sm text-body-sm text-error">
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

/* Insignias de estado (mis-reportes.html): caja con borde, icono y texto, nunca solo color */
const COLOR_ESTADO: Record<string, string> = {
  Recibido: "bg-secondary-container/40 border-secondary/40 text-secondary-fixed",
  Validado: "bg-primary-container/25 border-primary/50 text-primary-fixed",
  Programado: "bg-surface-container-high border-secondary/40 text-secondary",
  "En reparación": "bg-secondary-container/60 border-secondary/60 text-secondary-fixed",
  Reparado: "bg-primary-container border-transparent text-on-primary",
  Rechazado: "bg-error-container/40 border-error/50 text-on-error-container",
  Activo: "bg-secondary-container/50 border-secondary text-secondary-fixed",
  Histórico: "bg-surface-container-high border-outline-variant text-on-surface-variant",
};

export function Insignia({ estado }: { estado: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-label-md text-[12px] font-semibold ${COLOR_ESTADO[estado] ?? "border-outline-variant bg-surface-container-high"}`}
    >
      <Icono nombre={ICONO_ESTADO[estado] ?? "label"} className="text-[16px]" />
      {estado}
    </span>
  );
}

export function Pagination({ pagina, total, tam, onCambiar }: { pagina: number; total: number; tam: number; onCambiar: (p: number) => void }) {
  const paginas = Math.max(1, Math.ceil(total / tam));
  if (total <= tam) return null;
  return (
    <nav aria-label="Paginación" className="mt-6 flex items-center justify-between gap-3">
      <button type="button" className={btnSecundario} disabled={pagina <= 1} onClick={() => onCambiar(pagina - 1)}>
        <Icono nombre="chevron_left" /> Anterior
      </button>
      <span className="font-label-md text-label-md text-on-surface-variant">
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
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-surface-container-lowest/80 p-3 backdrop-blur-sm sm:items-center">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-titulo"
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-surface-container-low p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id="modal-titulo" className="font-headline-md text-headline-md text-secondary-fixed">
            {titulo}
          </h2>
          <button type="button" onClick={onCerrar} className="rounded-lg p-1 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface" aria-label="Cerrar">
            <Icono nombre="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
