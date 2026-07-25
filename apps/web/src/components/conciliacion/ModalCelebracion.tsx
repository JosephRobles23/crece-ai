"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Landmark,
  ScanSearch,
  FileText,
  Lightbulb,
  ArrowRight,
} from "lucide-react";

interface Props {
  pendientesRestantes: number;
  totalMovimientos: number;
  onClose: () => void;
}

const RAZONES = [
  {
    Icon: ScanSearch,
    titulo: "Detecta errores y fraudes a tiempo",
    detalle:
      "Un cargo duplicado, un abono mal registrado o un pago no autorizado puede pasar semanas sin detectarse. La conciliación lo captura de inmediato.",
  },
  {
    Icon: FileText,
    titulo: "Cumplimiento con SUNAT",
    detalle:
      "Tus libros contables deben coincidir con tus extractos bancarios. Una diferencia puede derivar en reparos tributarios en una fiscalización.",
  },
  {
    Icon: Lightbulb,
    titulo: "Decisiones con información real",
    detalle:
      "El flujo de caja proyectado solo es preciso si tus movimientos bancarios están conciliados. Sin esto, planificar pagos o inversiones es operar a ciegas.",
  },
];

const TOTAL_PASOS = 2;

export function ModalCelebracion({ pendientesRestantes, totalMovimientos, onClose }: Props) {
  const [paso, setPaso] = useState(0);

  const pct = totalMovimientos > 0
    ? Math.round(((totalMovimientos - pendientesRestantes) / totalMovimientos) * 100)
    : 100;

  const esUltimo = paso === TOTAL_PASOS - 1;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Card */}
      <div
        className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
        style={{ animation: "modalIn 0.25s cubic-bezier(.34,1.56,.64,1) both" }}
      >
        {/* Barra de pasos */}
        <div className="flex gap-1.5 px-6 pt-5">
          {Array.from({ length: TOTAL_PASOS }).map((_, i) => (
            <div
              key={i}
              className={`flex-1 h-1 rounded-full transition-all duration-300 ${
                i <= paso ? "bg-[var(--olive)]" : "bg-[var(--muted)]"
              }`}
            />
          ))}
        </div>

        {/* Contenido */}
        <div className="px-6 pt-6 pb-5 space-y-4">
          {/* Paso 0 — Celebración */}
          {paso === 0 && (
            <>
              <div className="flex flex-col items-center text-center gap-3">
                <div
                  className="w-20 h-20 rounded-full bg-[var(--success-bg)] flex items-center justify-center"
                  style={{ animation: "popIn 0.4s 0.1s cubic-bezier(.34,1.56,.64,1) both" }}
                >
                  <CheckCircle2 className="text-[var(--success)]" size={44} strokeWidth={1.5} />
                </div>
                <h2 className="text-xl font-extrabold text-[var(--olive)] leading-tight">
                  {pendientesRestantes === 0
                    ? "¡Terminaste todas las conciliaciones!"
                    : `¡Conciliado! Solo te quedan ${pendientesRestantes} por realizar`}
                </h2>
                <p className="text-sm text-[var(--olive-mid)] leading-relaxed">
                  {pendientesRestantes === 0
                    ? "Tu libro contable está 100 % alineado con tu banco. ¡Impecable!"
                    : "Cada conciliación que completas refuerza la salud financiera de tu empresa. ¡Sigue así!"}
                </p>
              </div>

              {/* Barra de progreso */}
              <div className="bg-[var(--ivory)] rounded-xl px-4 py-3">
                <div className="flex justify-between text-xs font-semibold text-[var(--olive-mid)] mb-2">
                  <span>Progreso de conciliación</span>
                  <span className="text-[var(--olive)] font-bold">{pct}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[var(--muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--olive)] transition-all duration-700"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-[var(--olive-light)] mt-1.5">
                  <span>{totalMovimientos - pendientesRestantes} conciliados</span>
                  <span>{pendientesRestantes} pendientes</span>
                </div>
              </div>
            </>
          )}

          {/* Paso 1 — Educación */}
          {paso === 1 && (
            <>
              <div className="flex flex-col items-center text-center gap-2">
                <div className="w-16 h-16 rounded-full bg-[var(--ivory)] flex items-center justify-center">
                  <Landmark className="text-[var(--olive)]" size={34} strokeWidth={1.5} />
                </div>
                <h2 className="text-lg font-extrabold text-[var(--olive)]">
                  La conciliación es el corazón de tus finanzas
                </h2>
              </div>

              <div className="space-y-3">
                {RAZONES.map(({ Icon, titulo, detalle }, i) => (
                  <div
                    key={i}
                    className="flex gap-3 bg-[var(--ivory)] rounded-xl p-3.5"
                    style={{ animation: `fadeUp 0.3s ${0.07 * i + 0.05}s both` }}
                  >
                    <div className="shrink-0 mt-0.5 w-8 h-8 rounded-lg bg-white flex items-center justify-center border border-[var(--border)]">
                      <Icon className="text-[var(--olive)]" size={16} strokeWidth={1.75} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[var(--olive)] leading-tight">{titulo}</p>
                      <p className="text-xs text-[var(--olive-mid)] mt-0.5 leading-relaxed">{detalle}</p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 pb-6">
          {!esUltimo ? (
            <>
              <button
                onClick={onClose}
                className="text-sm text-[var(--olive-light)] hover:text-[var(--olive)] transition underline-offset-2 hover:underline"
              >
                Omitir
              </button>
              <button
                onClick={() => setPaso((p) => p + 1)}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--olive)] text-[var(--ivory)] text-sm font-bold hover:opacity-90 transition"
              >
                ¿Por qué importa esto?
                <ArrowRight size={15} strokeWidth={2.5} />
              </button>
            </>
          ) : (
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-[var(--olive)] text-[var(--ivory)] text-sm font-bold hover:opacity-90 transition"
            >
              Entendido
            </button>
          )}
        </div>
      </div>

      <style>{`
        @keyframes modalIn {
          from { opacity: 0; transform: scale(0.88) translateY(16px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes popIn {
          from { opacity: 0; transform: scale(0.4); }
          to   { opacity: 1; transform: scale(1); }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}