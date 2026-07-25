import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sin conexión — Crece",
};

/**
 * Offline fallback, served by the service worker when a navigation request
 * cannot reach the network.
 *
 * Deliberately static and dependency-free: it must render from the precache
 * with no data, no auth and no JS bundle beyond the shell.
 */
export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--ivory)] p-6">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="font-serif text-3xl font-bold text-[var(--olive)]">
          Sin conexión
        </h1>
        <p className="text-sm leading-relaxed text-[var(--olive-light)]">
          No pudimos cargar esta página porque no hay internet. Las pantallas que
          ya visitaste siguen disponibles, y el asistente puede responder
          consultas de solo lectura con los datos guardados en este dispositivo.
        </p>
        <p className="text-xs leading-relaxed text-[var(--olive-light)]">
          Las acciones que requieren servidor — sincronizar con SUNAT, leer
          comprobantes con OCR y confirmar conciliaciones — se reanudarán cuando
          vuelva la conexión.
        </p>
      </div>
    </main>
  );
}
