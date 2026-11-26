export type Rol = "ciudadano" | "moderador" | "coordinador" | "enlace";

export interface Usuario {
  id: number;
  nombre: string;
  correo: string;
  rol: Rol;
  activo: boolean;
  creado_en: string;
}

export type Categoria = "bache" | "encharcamiento";

export interface Reporte {
  folio: string;
  categoria: Categoria;
  tipo_dano: string | null;
  tipo_dano_nombre: string | null;
  estado: string;
  sin_validar: boolean;
  lat: number;
  lng: number;
  calle: string;
  colonia_id: number | null;
  colonia: string | null;
  severidad: string | null;
  nivel_agua: string | null;
  tamano: string | null;
  profundidad: string | null;
  carril: string | null;
  senalizado: boolean | null;
  riesgo_personas: boolean | null;
  descripcion: string | null;
  confirmaciones: number;
  desmentidos: number;
  creado_en: string;
  actualizado_en: string;
  vigente_hasta: string | null;
  longevidad_dias: number | null;
  fecha_reparacion: string | null;
  ultima_actividad: string | null;
  distancia_m: number | null;
  motivo_rechazo: string | null;
  explicacion_rechazo: string | null;
}

export interface Historial {
  estado_anterior: string | null;
  estado_nuevo: string;
  comentario: string | null;
  creado_en: string;
}

export interface Detalle extends Reporte {
  historial: Historial[];
  es_mio: boolean;
  ya_respondi: boolean;
  puede_confirmar: boolean;
  transiciones_permitidas: string[];
  cuadrilla: string | null;
  fecha_programada: string | null;
}

export interface Pagina<T> {
  items: T[];
  total: number;
  pagina: number;
  tam: number;
}

export interface Catalogos {
  tipos_dano: { clave: string; nombre: string }[];
  motivos_rechazo: { id: number; nombre: string; requiere_explicacion: boolean }[];
  sectores: { id: number; nombre: string }[];
  colonias: { id: number; nombre: string; sector_id: number }[];
  niveles_agua: string[];
  estados_bache: string[];
  estados_encharcamiento: string[];
}

export interface Clima {
  disponible: boolean;
  mostrar: boolean;
  probabilidad: number | null;
  actualizado_en: string | null;
}

export interface ResultadoGeo {
  lat: number;
  lng: number;
  calle: string;
  colonia_texto: string;
  colonia_id: number | null;
  direccion: string;
}
