import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../api/client";

/** Carga datos con estados de carga y error; `refrescar` recarga sin parpadeo. */
export function useFetch<T>(cargar: (signal: AbortSignal) => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tic, setTic] = useState(0);
  const [silencioso, setSilencioso] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    if (!silencioso) setCargando(true);
    setError(null);
    cargar(ac.signal)
      .then((d) => {
        if (ac.signal.aborted) return;
        setData(d);
        setCargando(false);
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado.");
        setCargando(false);
      });
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tic]);

  const recargar = useCallback(() => {
    setSilencioso(false);
    setTic((t) => t + 1);
  }, []);
  const refrescar = useCallback(() => {
    setSilencioso(true);
    setTic((t) => t + 1);
  }, []);

  return { data, cargando, error, recargar, refrescar };
}
