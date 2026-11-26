import { useDocumentTitle } from "../lib/useDocumentTitle";

export default function Privacidad() {
  useDocumentTitle("Aviso de privacidad");
  return (
    <article className="mx-auto max-w-3xl rounded-2xl bg-surface-container-low p-6 shadow-xl sm:p-10">
      <h1 className="font-headline-xl text-headline-xl-mobile tracking-tight text-secondary-fixed sm:text-headline-xl">Aviso de privacidad</h1>
      <p className="mt-2 text-on-surface-variant">
        Conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (México).
        Documento de demostración de un proyecto académico (Asociación Civil «Calles Seguras Juárez», organización ficticia).
      </p>
      {[
        ["Responsable", "Asociación Civil «Calles Seguras Juárez», Ciudad Juárez, Chihuahua."],
        [
          "Datos que recabamos",
          "Nombre, correo electrónico y contraseña (guardada únicamente como hash, nadie puede verla) al crear tu cuenta, y la ubicación y descripción de los reportes que envías.",
        ],
        [
          "Para qué los usamos",
          "Para identificar quién reporta, evitar abusos, darte seguimiento a tus reportes y producir estadísticas agregadas para la autoridad municipal.",
        ],
        [
          "Qué se publica",
          "Ninguna pantalla pública ni archivo exportado muestra tu nombre, correo ni otro dato personal. Solo se publica el contenido del reporte (ubicación del daño, tipo, estado y fechas).",
        ],
        [
          "Tus derechos",
          "Puedes solicitar el acceso, rectificación, cancelación u oposición (derechos ARCO) al tratamiento de tus datos escribiendo a la asociación; el coordinador puede suspender tu cuenta.",
        ],
        ["Cambios al aviso", "Cualquier cambio se publicará en esta misma página."],
      ].map(([titulo, texto]) => (
        <section key={titulo} className="mt-6">
          <h2 className="text-headline-sm font-headline-sm">{titulo}</h2>
          <p className="mt-1 text-body-lg text-on-surface-variant">{texto}</p>
        </section>
      ))}
    </article>
  );
}
