"use client";

import { useState, useMemo } from "react";
import type { Movimiento, Comprobante, AdicionalConciliacion, ResumenConciliacion } from "@/types/conciliacion";

interface Props {
  movimiento: Movimiento;
  comprobantes: Comprobante[];
  onClose: () => void;
  onConciliar: (movimientoId: string, comprobanteIds: string[], adicionales: AdicionalConciliacion[], observaciones: string) => void;
}

const fmt = (v: number) => `S/ ${v.toLocaleString("es-PE", { minimumFractionDigits: 2 })}`;

function calcResumen(movimiento: Movimiento, seleccionados: Comprobante[], adicionales: AdicionalConciliacion[]): ResumenConciliacion {
  const totalPagos = movimiento.importe;
  const totalComprobantes = seleccionados.reduce((a, c) => a + c.importeNeto, 0);
  const totalAdicionales = adicionales.reduce((a, d) => a + d.importe, 0);
  const totalNeto = totalComprobantes - totalAdicionales;
  const saldo = totalNeto - totalPagos;
  const porcentaje = totalNeto > 0 ? Math.min((totalPagos / totalNeto) * 100, 100) : 0;
  return {
    saldo,
    porcentajeConciliado: porcentaje,
    totalComprobantesNeto: totalNeto,
    totalPagos,
    estado: seleccionados.length === 0 ? "sin_seleccion" : saldo === 0 ? "ok" : saldo > 0 ? "parcial" : "exceso",
  };
}

export function PanelConciliacion({ movimiento, comprobantes, onClose, onConciliar }: Props) {
  const [tab, setTab] = useState<"sugerencias" | "todos">("sugerencias");
  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set());
  const [adicionales, setAdicionales] = useState<AdicionalConciliacion[]>([]);
  const [observaciones, setObservaciones] = useState("");
  const [autoDetraccion, setAutoDetraccion] = useState(false);

  // Sugerencias: comprobantes cuyo importe neto es cercano al del movimiento (±10%)
  const sugerencias = useMemo(() =>
    comprobantes.filter((c) => Math.abs(c.importeNeto - movimiento.importe) / movimiento.importe < 0.1),
    [comprobantes, movimiento.importe]
  );

  const listaVisible = tab === "sugerencias" ? sugerencias : comprobantes;

  const toggle = (id: string) =>
    setSeleccionados((prev) => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });

  const toggleAll = () => {
    if (seleccionados.size === listaVisible.length) setSeleccionados(new Set());
    else setSeleccionados(new Set(listaVisible.map((c) => c.id)));
  };

  const seleccionadosData = comprobantes.filter((c) => seleccionados.has(c.id));
  const resumen = calcResumen(movimiento, seleccionadosData, adicionales);

  const puedeConfirmar = resumen.estado !== "exceso" && resumen.estado !== "sin_seleccion";

  const agregarAdicional = () =>
    setAdicionales((prev) => [...prev, { tipo: "descuento", descripcion: "", importe: 0 }]);

  const saldoPositivo = resumen.saldo >= 0;

  const estadoLabel = resumen.estado === "ok" ? "Conciliado" : resumen.estado === "parcial" ? "Parcialmente conciliado" : resumen.estado === "exceso" ? "Exceso de pago" : "Por conciliar";

  return (
    <div className="fixed inset-0 z-40 flex">
      {/* Backdrop — lista visible pero oscurecida detrás */}
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      {/* Panel */}
      <div className="relative z-50 ml-auto w-full max-w-5xl bg-white shadow-2xl flex flex-col h-full overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="text-[var(--terracotta)] font-bold text-lg hover:opacity-70">✕</button>
            <h2 className="text-lg font-bold text-[var(--olive)]">Conciliación</h2>
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} className="px-4 py-2 rounded-xl border border-[var(--muted)] text-sm font-semibold text-[var(--olive-mid)] hover:bg-[var(--ivory)] transition">
              Cancelar
            </button>
            <button
              disabled={!puedeConfirmar}
              onClick={() => onConciliar(movimiento.id, [...seleccionados], adicionales, observaciones)}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[var(--olive)] text-[var(--ivory)] hover:opacity-90 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Conciliar
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 overflow-hidden">
          {/* Main column */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            {/* Ingresos seleccionados */}
            <div>
              <h3 className="text-base font-bold text-[var(--olive)] mb-3">Ingresos seleccionados</h3>
              <div className="rounded-xl border border-[var(--border)] overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--ivory)] border-b border-[var(--border)]">
                    <tr>
                      {["Operación", "Fecha", "Ordenante", "Descripción", "Importe"].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="px-4 py-3 font-bold text-[var(--olive)]">{movimiento.operacion}</td>
                      <td className="px-4 py-3 text-[var(--olive-mid)]">{new Date(movimiento.fecha + "T00:00:00").toLocaleDateString("es-PE")}</td>
                      <td className="px-4 py-3 text-[var(--olive-mid)]">{movimiento.ordenante ?? "—"}</td>
                      <td className="px-4 py-3 text-[var(--olive-mid)]">{movimiento.descripcion}</td>
                      <td className="px-4 py-3 font-bold text-[var(--olive)]">{fmt(movimiento.importe)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Comprobantes */}
            <div>
              <h3 className="text-base font-bold text-[var(--olive)] mb-3">Selecciona los comprobantes a conciliar</h3>

              <div className="flex items-center justify-between mb-3">
                <div className="flex gap-2">
                  <button
                    onClick={() => setTab("sugerencias")}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition ${
                      tab === "sugerencias"
                        ? "bg-[var(--olive)] text-[var(--ivory)]"
                        : "border border-[var(--muted)] text-[var(--olive-mid)] hover:border-[var(--olive-mid)]"
                    }`}
                  >
                    ★ Sugerencias
                  </button>
                  <button
                    onClick={() => setTab("todos")}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition ${
                      tab === "todos"
                        ? "bg-[var(--olive)] text-[var(--ivory)]"
                        : "border border-[var(--muted)] text-[var(--olive-mid)] hover:border-[var(--olive-mid)]"
                    }`}
                  >
                    ≡ Ver todos
                  </button>
                </div>
                <label className="flex items-center gap-2 text-sm text-[var(--olive-mid)]">
                  <button
                    role="switch"
                    aria-checked={autoDetraccion}
                    onClick={() => setAutoDetraccion(!autoDetraccion)}
                    className={`relative w-10 h-5 rounded-full transition ${autoDetraccion ? "bg-[var(--olive)]" : "bg-[var(--muted)]"}`}
                  >
                    <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${autoDetraccion ? "translate-x-5" : ""}`} />
                  </button>
                  Auto-detracción
                </label>
              </div>

              <div className="rounded-xl border border-[var(--border)] overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--ivory)] border-b border-[var(--border)]">
                    <tr>
                      <th className="px-4 py-3 w-10">
                        <input
                          type="checkbox"
                          checked={listaVisible.length > 0 && listaVisible.every((c) => seleccionados.has(c.id))}
                          onChange={toggleAll}
                          className="accent-[var(--olive)]"
                        />
                      </th>
                      {["Serie-Número", "Emisión", "Vencimiento", "Nombre", "Imp. Total", "Imp. Neto"].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {listaVisible.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-sm text-[var(--olive-light)]">
                          No hay comprobantes disponibles
                        </td>
                      </tr>
                    ) : (
                      listaVisible.map((c) => {
                        const checked = seleccionados.has(c.id);
                        return (
                          <tr
                            key={c.id}
                            onClick={() => toggle(c.id)}
                            className={`cursor-pointer transition ${checked ? "bg-[var(--gold-bg)]" : "hover:bg-[var(--ivory)]"}`}
                          >
                            <td className="px-4 py-3">
                              <input type="checkbox" checked={checked} readOnly className="accent-[var(--olive)]" />
                            </td>
                            <td className="px-4 py-3 font-semibold text-[var(--olive)]">{c.serieNumero}</td>
                            <td className="px-4 py-3 text-[var(--olive-mid)]">{new Date(c.fechaEmision + "T00:00:00").toLocaleDateString("es-PE")}</td>
                            <td className="px-4 py-3 text-[var(--olive-mid)]">{new Date(c.fechaVencimiento + "T00:00:00").toLocaleDateString("es-PE")}</td>
                            <td className="px-4 py-3 text-[var(--olive-mid)] max-w-[150px] truncate">{c.nombre}</td>
                            <td className="px-4 py-3 font-semibold text-[var(--olive)]">{fmt(c.importeTotal)}</td>
                            <td className="px-4 py-3 font-semibold text-[var(--olive)]">{fmt(c.importeNeto)}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Adicionales */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold text-[var(--olive)]">Adicionales</h3>
                <button
                  onClick={agregarAdicional}
                  className="flex items-center gap-1 text-sm font-semibold text-[var(--olive)] border border-[var(--muted)] rounded-xl px-3 py-1.5 hover:bg-[var(--ivory)] transition"
                >
                  + Agregar
                </button>
              </div>

              {adicionales.length === 0 ? (
                <div className="rounded-xl border border-[var(--border)] p-6 flex items-center justify-center gap-3 text-[var(--olive-light)]">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                  <span className="text-sm">Agrega notas de venta, notas de crédito y/o descuentos</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {adicionales.map((a, i) => (
                    <div key={i} className="flex gap-2 items-center">
                      <select
                        value={a.tipo}
                        onChange={(e) => {
                          const copy = [...adicionales];
                          copy[i] = { ...copy[i], tipo: e.target.value as AdicionalConciliacion["tipo"] };
                          setAdicionales(copy);
                        }}
                        className="border border-[var(--muted)] rounded-lg px-3 py-2 text-sm text-[var(--olive-mid)] focus:outline-none"
                      >
                        <option value="nota_credito">Nota de crédito</option>
                        <option value="descuento">Descuento</option>
                        <option value="otro">Otro</option>
                      </select>
                      <input
                        placeholder="Descripción"
                        value={a.descripcion}
                        onChange={(e) => {
                          const copy = [...adicionales];
                          copy[i] = { ...copy[i], descripcion: e.target.value };
                          setAdicionales(copy);
                        }}
                        className="flex-1 border border-[var(--muted)] rounded-lg px-3 py-2 text-sm focus:outline-none"
                      />
                      <input
                        type="number"
                        placeholder="Importe"
                        value={a.importe || ""}
                        onChange={(e) => {
                          const copy = [...adicionales];
                          copy[i] = { ...copy[i], importe: parseFloat(e.target.value) || 0 };
                          setAdicionales(copy);
                        }}
                        className="w-28 border border-[var(--muted)] rounded-lg px-3 py-2 text-sm focus:outline-none"
                      />
                      <button
                        onClick={() => setAdicionales(adicionales.filter((_, j) => j !== i))}
                        className="text-[var(--terracotta)] hover:opacity-70 text-lg"
                      >✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar resumen */}
          <div className="w-72 border-l border-[var(--border)] flex flex-col">
            <div className="p-5 space-y-4 flex-1">
              <h3 className="text-base font-bold text-[var(--olive)]">Resumen</h3>

              {/* Saldo card */}
              <div className={`rounded-xl p-4 ${saldoPositivo ? "bg-[var(--olive)]" : "bg-[var(--muted)]"}`}>
                <div className="flex justify-between items-center">
                  <span className={`text-sm font-bold ${saldoPositivo ? "text-[var(--lime)]" : "text-[var(--olive-mid)]"}`}>Saldo</span>
                  <span className={`text-base font-extrabold ${saldoPositivo ? "text-white" : "text-[var(--olive)]"}`}>
                    {resumen.saldo < 0 ? "-" : ""}{fmt(Math.abs(resumen.saldo))}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span className={`text-xs ${saldoPositivo ? "text-[var(--ivory)]/70" : "text-[var(--olive-light)]"}`}>{estadoLabel}</span>
                  <span className={`text-xs font-bold ${saldoPositivo ? "text-[var(--lime)]" : "text-[var(--olive-mid)]"}`}>
                    {resumen.porcentajeConciliado.toFixed(2)}%
                  </span>
                </div>
              </div>

              {/* Desglose */}
              <div className="space-y-2 border-t border-[var(--border)] pt-3">
                <div className="flex justify-between text-sm">
                  <span className="text-[var(--olive-mid)]">Total comprobante(s) neto:</span>
                  <span className="font-semibold text-[var(--olive)]">{fmt(resumen.totalComprobantesNeto)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[var(--olive-mid)]">Total pago(s):</span>
                  <span className="font-semibold text-[var(--olive)]">- {fmt(resumen.totalPagos)}</span>
                </div>
              </div>
            </div>

            {/* Observaciones */}
            <div className="p-5 border-t border-[var(--border)]">
              <textarea
                placeholder="Observaciones (opcional)"
                value={observaciones}
                onChange={(e) => e.target.value.length <= 200 && setObservaciones(e.target.value)}
                rows={4}
                className="w-full border border-[var(--muted)] rounded-xl px-3 py-2 text-sm text-[var(--olive)] resize-none focus:outline-none focus:border-[var(--olive)]"
              />
              <p className="text-xs text-[var(--olive-light)] text-right mt-1">
                Cantidad de caracteres: {observaciones.length} / 200
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}