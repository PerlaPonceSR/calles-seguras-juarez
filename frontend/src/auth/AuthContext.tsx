import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, EVENTO_SESION_EXPIRADA, api, getToken, setToken } from "../api/client";
import type { Usuario } from "../api/types";

interface Sesion {
  token: string;
  usuario: Usuario;
}

interface DatosRegistro {
  nombre: string;
  correo: string;
  password: string;
  acepta_privacidad: boolean;
}

interface AuthCtx {
  user: Usuario | null;
  cargando: boolean;
  login: (correo: string, password: string) => Promise<Usuario>;
  registrar: (datos: DatosRegistro) => Promise<Usuario>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState<boolean>(() => getToken() !== null);

  useEffect(() => {
    if (!getToken()) return;
    api<Usuario>("/auth/me")
      .then(setUser)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) setToken(null);
      })
      .finally(() => setCargando(false));
  }, []);

  useEffect(() => {
    const alExpirar = () => setUser(null);
    window.addEventListener(EVENTO_SESION_EXPIRADA, alExpirar);
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, alExpirar);
  }, []);

  const login = useCallback(async (correo: string, password: string) => {
    const s = await api<Sesion>("/auth/login", { method: "POST", body: { correo, password } });
    setToken(s.token);
    setUser(s.usuario);
    return s.usuario;
  }, []);

  const registrar = useCallback(async (datos: DatosRegistro) => {
    const s = await api<Sesion>("/auth/registro", { method: "POST", body: datos });
    setToken(s.token);
    setUser(s.usuario);
    return s.usuario;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api<void>("/auth/logout", { method: "POST" });
    } catch {
      /* si el token ya no es válido, igual se cierra la sesión local */
    }
    setToken(null);
    setUser(null);
  }, []);

  const valor = useMemo(() => ({ user, cargando, login, registrar, logout }), [user, cargando, login, registrar, logout]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}
