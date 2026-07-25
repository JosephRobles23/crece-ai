"use client";

import { useState } from "react";
import type { TipoMovimiento, Movimiento, Moneda } from "@/types/conciliacion";

interface Props {
  tipo: TipoMovimiento;
  onClose: () => void;
  onRegistrar: (m: Omit<Movimiento, "id" | "estado" | "comprobantes">) => void;
}

const CATEGORIAS = ["Ventas", "Proveedores", "Planilla", "Impuestos", "Servicios", "Otros"];

export function ModalRegistrar({ tipo, onClose, onRegistrar }: Props) {
  const esIngreso = tipo === "ingreso";
  const hoy = new Date().toISOString().split("T")[0];

  const [tipoPago, setTipoPago] = useState<"cuenta" | "efectivo">("cuenta");
  const [moneda, setMoneda] = useState<Moneda>("PEN");
  const [importe, setImporte] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const [operacion, setOperacion] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [categoria, setCategoria] = useState("");
  const [cliente, setCliente] = useState("");
  const [ordenante, setOrdenante] = useState("");
  const [proveedor, setProveedor] = useState("");

  const importeNum = parseFloat(importe);
  const valido = !isNaN(importeNum) && importeNum > 0 && fecha;

  const handleSubmit = () => {
    if (!valido) return;
    onRegistrar({
      tipo,
      fecha,
      operacion,
      descripcion,
      importe: importeNum,
      moneda,
      categoria: categoria || undefined,
      tipoPago,
      ...(esIngreso ? { ordenante: ordenante || undefined } : { beneficiario: proveedor || undefined }),
      ctaDestino: tipoPago === "cuenta" && esIngreso ? "CTA(S/) **0012" : undefined,
      ctaOrigen: tipoPago === "cuenta" && !esIngreso ? "CTA(S/) **0012" : undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-y-auto max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <h2 className="text-lg font-bold text-[var(--olive)]">
            Registrar {esIngreso ? "ingreso" : "egreso"}
          </h2>
          <button onClick={onClose} className="text-[var(--terracotta)] hover:opacity-70 text-xl font-bold">✕</button>
        </div>

        <div className="px-6 pb-6 space-y-4">
          {/* Tipo pago toggle */}
          <div className="flex gap-2">
            {(["cuenta", "efectivo"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTipoPago(t)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition ${
                  tipoPago === t
                    ? "bg-[var(--olive)] text-[var(--ivory)] border-[var(--olive)]"
                    : "text-[var(--olive-mid)] border-[var(--muted)] hover:border-[var(--olive-mid)]"
                }`}
              >
                {t === "cuenta" ? "🏦 Pago en cuenta" : "💳 Pago en efectivo"}
              </button>
            ))}
          </div>

          {/* Importe */}
          <div>
            <label className="block text-xs font-semibold text-[var(--olive-mid)] mb-1">Importe</label>
            <div className="flex">
              <select
                value={moneda}
                onChange={(e) => setMoneda(e.target.value as Moneda)}
                className="border border-r-0 border-[var(--muted)] rounded-l-lg px-3 py-2 text-sm text-[var(--olive)] bg-[var(--ivory)] focus:outline-none"
              >
                <option value="PEN">S/</option>
                <option value="USD">$</option>
              </select>
              <input
                type="number"
                placeholder="0.00"
                value={importe}
                onChange={(e) => setImporte(e.target.value)}
                className="flex-1 border border-[var(--muted)] rounded-r-lg px-3 py-2 text-sm text-[var(--olive)] focus:outline-none focus:border-[var(--olive)]"
              />
            </div>
          </div>

          {/* Fecha + Operación */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--olive-mid)] mb-1">Fecha</label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full border border-[var(--muted)] rounded-lg px-3 py-2 text-sm text-[var(--olive)] focus:outline-none focus:border-[var(--olive)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--olive-mid)] mb-1">N° de operación <span className="font-normal">(opcional)</span></label>
              <input
                type="text"
                placeholder="N° de operación"
                value={operacion}
                onChange={(e) => setOperacion(e.target.value)}
                className="w-full border border-[var(--muted)] rounded-lg px-3 py-2 text-sm text-[var(--olive)] focus:outline-none focus:border-[var(--olive)]"
              />
            </div>
          </div>

          {/* Descripción */}
          <div>
            <input
              type="text"
              placeholder="Descripción (opcional)"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="w-full border border-[var(--muted)] rounded-lg px-3 py-2 text-sm text-[var(--olive)] focus:outline-none focus:border-[var(--olive)]"
            />
          </div>

          {/* Categoría */}
          <div>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="w-full border border-[var(--muted)] rounded-lg px-3 py-2 text-sm text-[var(--olive-mid)] focus:outline-none focus:border-[var(--olive)]"
            >
              <option value="">Seleccionar categoría (opcional)</option>
              {CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Información adicional */}
          <div>
            <p className="text-sm font-bold text-[var(--olive)] mb-3">Información adicional</p>
            {esIngreso ? (
              <div className="space-y-3">
                <select value={cliente} onChange={(e) => setCliente(e.target.value)} className="w-full border border-[var(--muted)] rounded-lg px-3 py-2 text-sm text-[var(--olive-mid)] focus:outline-none">
                  <option value="">Seleccionar cliente (opcional)</option>
                  <option>CIA MINERA PODEROSA S A</option>
                  <option>HUCOMI SERVICIOS GENERALES SAC</option>
                  <option>CABALLERO DIAZ FROILAN AUGUSTO</option>
                </select>
                <select value={ordenante} onChange={(e) => setOrdenante(e.target.value)} className="w-full border border-[var(--muted)] rounded-lg px-3 py-2 text-sm text-[var(--olive-mid)] focus:outline-none">
                  <option value="">Seleccionar ordenante (opcional)</option>
                  <option>CIA MINERA PODEROSA S A</option>
                  <option>SANDRA PAOLA CONTRERAS C.</option>
                  <option>JHONATAN EDSON RIQUEZ HU.</option>
                </select>
              </div>
            ) : (
              <select value={proveedor} onChange={(e) => setProveedor(e.target.value)} className="w-full border border-[var(--muted)] rounded-lg px-3 py-2 text-sm text-[var(--olive-mid)] focus:outline-none">
                <option value="">Seleccionar proveedor (opcional)</option>
                <option>TRANSPORTES RIMAC SRL</option>
                <option>LOGISTICA ANDINA EIRL</option>
                <option>SERVICIOS GENERALES LIMA SAC</option>
              </select>
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 pt-2">
            <button onClick={onClose} className="px-5 py-2 rounded-xl border border-[var(--muted)] text-sm font-semibold text-[var(--olive-mid)] hover:bg-[var(--ivory)] transition">
              Cancelar
            </button>
            <button
              onClick={handleSubmit}
              disabled={!valido}
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-[var(--olive)] text-[var(--ivory)] transition hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Registrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}