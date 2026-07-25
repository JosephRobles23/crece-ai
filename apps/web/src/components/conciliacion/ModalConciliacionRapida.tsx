"use client";

import { useState, useMemo } from "react";
import type { Movimiento, Comprobante, SugerenciaConciliacion } from "@/types/conciliacion";

interface Props {
  movimientos: Movimiento[];
  comprobantes: Comprobante[];
  onClose: () => void;
  onConciliar: (matches: SugerenciaConciliacion[]) => void;
}

const fmt = (v: number) => `S/ ${v.toLocaleString("es-PE", { minimumFractionDigits: 2 })}`;

export function ModalConciliacionRapida({ movimientos, comprobantes, onClose, onConciliar }: Props) {
  const matches = useMemo<SugerenciaConciliacion[]>(() => {
    const usados = new Set<string>();
    const result: SugerenciaConciliacion[] = [];
    for (const mov of movimientos.filter((m) => m.estado === "pendiente")) {
      const match = comprobantes.find(
        (c) => !usados.has(c.id) && Math.abs(c.importeNeto - mov.importe) < 0.01 && mov.moneda === c.moneda
      );
      if (match) {
        usados.add(match.id);
        result.push({ movimiento: mov, comprobante: match, scoreMatch: 100 });
      }
    }
    return result;
  }, [movimientos, comprobantes]);

  const [rechazados, setRechazados] = useState<Set<string>>(new Set());

  const toggleRechazar = (id: string) =>
    setRechazados((prev) => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });

  const pendientes = matches.filter((m) => !rechazados.has(m.movimiento.id));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative z-10 w-full max-w-3xl bg-white rounded-2xl shadow-2xl max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-3 border-b border-[var(--border)]">
          <div>
            <h2 className="text-lg font-bold text-[var(--olive)]">Conciliación rápida</h2>
            <p className="text-sm text-[var(--olive-mid)] mt-0.5">
              Concilia los pagos que hacen match exacto entre el monto del pago y el valor del comprobante.
            </p>
          </div>
          <button onClick={onClose} className="text-[var(--terracotta)] hover:opacity-70 text-xl font-bold ml-4">✕</button>
        </div>

        {/* Table header */}
        <div className="grid grid-cols-[1fr_40px_1fr_100px] gap-4 px-6 py-3 bg-[var(--ivory)] border-b border-[var(--border)]">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Ingresos</span>
          <span />
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Comprobantes</span>
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--olive-light)] text-right">Acciones</span>
        </div>

        {/* Matches */}
        <div className="overflow-y-auto flex-1 divide-y divide-[var(--border)]">
          {matches.length === 0 ? (
            <div className="p-12 text-center text-sm text-[var(--olive-mid)]">
              No se encontraron coincidencias exactas entre pagos y comprobantes.
            </div>
          ) : (
            matches.map((m) => {
              const rechazado = rechazados.has(m.movimiento.id);
              return (
                <div
                  key={m.movimiento.id}
                  className={`grid grid-cols-[1fr_40px_1fr_100px] gap-4 items-center px-6 py-4 transition ${rechazado ? "opacity-40" : ""}`}
                >
                  {/* Movimiento */}
                  <div className="border border-[var(--muted)] rounded-xl p-3 space-y-1">
                    <p className="text-sm font-bold text-[var(--olive)]">{m.movimiento.ordenante ?? m.movimiento.descripcion}</p>
                    <p className="text-xs text-[var(--olive-light)]">
                      # {m.movimiento.operacion} | {new Date(m.movimiento.fecha + "T00:00:00").toLocaleDateString("es-PE")}
                    </p>
                    <p className="text-xs text-[var(--olive-mid)] truncate">{m.movimiento.descripcion}</p>
                    <p className="text-sm font-bold text-[var(--olive)]">{fmt(m.movimiento.importe)}</p>
                  </div>

                  {/* Swap icon */}
                  <div className="flex items-center justify-center text-[var(--olive-light)]">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M7 16V4m0 0L3 8m4-4 4 4" />
                      <path d="M17 8v12m0 0 4-4m-4 4-4-4" />
                    </svg>
                  </div>

                  {/* Comprobante */}
                  <div className="border border-[var(--muted)] rounded-xl p-3 space-y-1">
                    <p className="text-sm font-bold text-[var(--olive)]">{m.comprobante.nombre}</p>
                    <p className="text-xs text-[var(--olive-mid)]">{m.comprobante.serieNumero}</p>
                    <p className="text-xs text-[var(--olive-light)]">
                      Emisión: {new Date(m.comprobante.fechaEmision + "T00:00:00").toLocaleDateString("es-PE")}
                    </p>
                    <p className="text-xs text-[var(--olive-mid)]">Importe total: {fmt(m.comprobante.importeTotal)}</p>
                  </div>

                  {/* Acciones */}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => rechazado ? toggleRechazar(m.movimiento.id) : undefined}
                      className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                        rechazado
                          ? "bg-[var(--muted)] text-[var(--olive-mid)]"
                          : "bg-[var(--success)] text-white hover:opacity-90"
                      }`}
                    >
                      ✓
                    </button>
                    <button
                      onClick={() => toggleRechazar(m.movimiento.id)}
                      className="w-9 h-9 rounded-full flex items-center justify-center border border-[var(--muted)] text-[var(--olive-light)] hover:border-[var(--terracotta)] hover:text-[var(--terracotta)] transition"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
          <button onClick={onClose} className="px-5 py-2 rounded-xl border border-[var(--muted)] text-sm font-semibold text-[var(--olive-mid)] hover:bg-[var(--ivory)] transition">
            Cancelar
          </button>
          {pendientes.length > 0 && (
            <button
              onClick={() => { onConciliar(pendientes); onClose(); }}
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-[var(--olive)] text-[var(--ivory)] hover:opacity-90 transition"
            >
              Conciliar {pendientes.length} match{pendientes.length !== 1 ? "es" : ""}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
