import { useEffect } from "react";

export function useDocumentTitle(titulo: string): void {
  useEffect(() => {
    document.title = `${titulo} · Calles Seguras Juárez`;
  }, [titulo]);
}
