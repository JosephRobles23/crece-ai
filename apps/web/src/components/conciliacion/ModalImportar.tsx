"use client";

import { useState, useRef } from "react";
import type { Movimiento } from "@/types/conciliacion";

interface Props {
  onClose: () => void;
  onImportar: (movimientos: Omit<Movimiento, "id" | "estado" | "comprobantes">[]) => void;
}

const CUENTAS = ["BCP CTA(S/) **0012", "BBVA CTA(S/) **3341", "Interbank CTA(S/) **8821"];

export function ModalImportar({ onClose, onImportar }: Props) {
  const [cuenta, setCuenta] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const valido = cuenta && archivo;

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f && /\.(xlsx?|csv)$/i.test(f.name)) setArchivo(f);
  };

  const handleImportar = () => {
    if (!valido) return;
    onImportar([]);
    onClose();
  };

  const descargarPlantilla = () => {
    const a = document.createElement("a");
    a.href = "/templates/carga-masiva-ingresos.xlsx";
    a.download = "carga-masiva-ingresos.xlsx";
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-white rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <h2 className="text-lg font-bold text-[var(--olive)]">Importar ingresos</h2>
          <button onClick={onClose} className="text-[var(--terracotta)] hover:opacity-70 text-xl font-bold">✕</button>
        </div>

        <div className="px-6 pb-6 space-y-4">
          <div>
            <p className="text-sm font-semibold text-[var(--olive)] mb-2">Recomendaciones antes de subir tu archivo:</p>
            <ul className="space-y-1 text-sm text-[var(--olive-mid)]">
              <li>• Formatos permitidos XSL, XLSX, CSV.</li>
              <li>• Peso máximo 200MB.</li>
              <li>• Máxima filas permitidas 5,000.</li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold text-[var(--olive)] mb-2">Selecciona la cuenta a la que se cargarán los ingresos</p>
            <select
              value={cuenta}
              onChange={(e) => setCuenta(e.target.value)}
              className="w-full border border-[var(--muted)] rounded-lg px-3 py-2 text-sm text-[var(--olive-mid)] focus:outline-none focus:border-[var(--olive)]"
            >
              <option value="">Cuenta</option>
              {CUENTAS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Drop zone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition ${
              dragging ? "border-[var(--olive)] bg-[var(--ivory)]" : "border-[var(--muted)] hover:border-[var(--olive-light)]"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) setArchivo(f); }}
            />
            <div className="flex flex-col items-center gap-2 text-[var(--olive-mid)]">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--olive-light)]">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <polyline points="9 15 12 12 15 15" />
              </svg>
              {archivo ? (
                <p className="text-sm font-semibold text-[var(--olive)]">{archivo.name}</p>
              ) : (
                <>
                  <p className="text-sm font-semibold">Elija tu archivo excel</p>
                  <p className="text-xs">Revisa las reglas</p>
                </>
              )}
            </div>
          </div>

          <button onClick={descargarPlantilla} className="text-sm font-semibold text-[var(--success)] hover:underline">
            Descargar la plantilla Excel
          </button>

          <div className="flex justify-end gap-3 pt-2">
            <button onClick={onClose} className="px-5 py-2 rounded-xl border border-[var(--muted)] text-sm font-semibold text-[var(--olive-mid)] hover:bg-[var(--ivory)] transition">
              Cancelar
            </button>
            <button
              onClick={handleImportar}
              disabled={!valido}
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-[var(--olive)] text-[var(--ivory)] transition hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Importar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
