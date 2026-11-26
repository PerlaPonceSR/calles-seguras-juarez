import { Link } from "react-router-dom";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { btnPrimario } from "../components/ui";

export default function NoEncontrada() {
  useDocumentTitle("Página no encontrada");
  return (
    <section className="py-20 text-center">
      <h1 className="font-headline-xl text-[88px] font-bold leading-none tracking-tight text-secondary-fixed">404</h1>
      <p className="mt-2 text-on-surface-variant">No encontramos la página que buscas.</p>
      <Link to="/" className={`${btnPrimario} mt-6`}>
        Ir al inicio
      </Link>
    </section>
  );
}
