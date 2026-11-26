const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "/api";
const CLAVE_TOKEN = "cs_token";

export const EVENTO_SESION_EXPIRADA = "cs:sesion-expirada";

export function getToken(): string | null {
  try {
    return localStorage.getItem(CLAVE_TOKEN);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(CLAVE_TOKEN, token);
    else localStorage.removeItem(CLAVE_TOKEN);
  } catch {
    /* almacenamiento no disponible */
  }
}

export class ApiError extends Error {
  status: number;
  errores: Record<string, string>;
  data: unknown;

  constructor(status: number, mensaje: string, errores: Record<string, string> = {}, data: unknown = null) {
    super(mensaje);
    this.status = status;
    this.errores = errores;
    this.data = data;
  }
}

type Params = Record<string, string | number | boolean | undefined | null>;

interface Opciones {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  params?: Params;
  signal?: AbortSignal;
}

function construirUrl(ruta: string, params?: Params): string {
  const url = new URL(BASE + ruta, window.location.origin);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

async function pedir(ruta: string, op: Opciones): Promise<Response> {
  const token = getToken();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (op.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  let resp: Response;
  try {
    resp = await fetch(construirUrl(ruta, op.params), {
      method: op.method ?? "GET",
      headers,
      body: op.body !== undefined ? JSON.stringify(op.body) : undefined,
      signal: op.signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.");
  }
  if (!resp.ok) {
    let data: { detail?: string; errores?: Record<string, string> } | null = null;
    try {
      data = await resp.json();
    } catch {
      data = null;
    }
    if (resp.status === 401 && token && !ruta.startsWith("/auth/login")) {
      setToken(null);
      window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
    }
    throw new ApiError(
      resp.status,
      (typeof data?.detail === "string" && data.detail) || "Ocurrió un error inesperado. Inténtalo de nuevo.",
      data?.errores ?? {},
      data,
    );
  }
  return resp;
}

export async function api<T>(ruta: string, op: Opciones = {}): Promise<T> {
  const resp = await pedir(ruta, op);
  if (resp.status === 204) return undefined as T;
  return (await resp.json()) as T;
}

export async function descargar(ruta: string, nombre: string, params?: Params): Promise<void> {
  const resp = await pedir(ruta, { params });
  const blob = await resp.blob();
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(blob);
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(enlace.href);
}
