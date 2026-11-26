const ZONA = "America/Ciudad_Juarez"; // RN-02: hora local de Ciudad Juárez

const fmtFechaHora = new Intl.DateTimeFormat("es-MX", { timeZone: ZONA, dateStyle: "medium", timeStyle: "short" });
const fmtFecha = new Intl.DateTimeFormat("es-MX", { timeZone: ZONA, dateStyle: "medium" });

export const fechaHora = (iso: string | null | undefined): string => (iso ? fmtFechaHora.format(new Date(iso)) : "—");
export const fecha = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  // las fechas sin hora (YYYY-MM-DD) se muestran tal cual, sin desfase de zona
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return fmtFecha.format(new Date(`${iso}T12:00:00`));
  return fmtFecha.format(new Date(iso));
};

export function antiguedad(iso: string): string {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return "hace un momento";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return `hace ${d} ${d === 1 ? "día" : "días"}`;
}

export function distancia(m: number): string {
  return m < 1000 ? `a ${Math.round(m)} m` : `a ${(m / 1000).toFixed(1)} km`;
}

export const NIVELES_AGUA: Record<string, string> = {
  a_un_lado: "A un lado de la calle",
  cubre_carril: "Cubre un carril",
  media_llanta: "A media llanta",
  intransitable: "Intransitable",
};
export const TAMANOS: Record<string, string> = {
  chico: "Chico (menos de 30 cm)",
  mediano: "Mediano (30 cm a 1 m)",
  grande: "Grande (más de 1 m)",
};
export const PROFUNDIDADES: Record<string, string> = {
  superficial: "Superficial",
  moderada: "Moderada",
  profunda: "Profunda",
};
export const CARRILES: Record<string, string> = {
  derecho: "Carril derecho",
  izquierdo: "Carril izquierdo",
  central: "Carril central",
  acotamiento: "Acotamiento",
};
export const ROLES: Record<string, string> = {
  ciudadano: "Ciudadano",
  moderador: "Moderador",
  coordinador: "Coordinador",
  enlace: "Enlace municipal",
};

export const ICONO_ESTADO: Record<string, string> = {
  Recibido: "hourglass_top",
  Validado: "verified",
  Programado: "event",
  "En reparación": "construction",
  Reparado: "check_circle",
  Rechazado: "block",
  Activo: "water_drop",
  Histórico: "history",
};
