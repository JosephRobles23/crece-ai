"use client";

import { useMemo } from "react";

interface AgingBucket {
  range: string;
  total: number;
  count: number;
}

interface AgingDonutProps {
  buckets: AgingBucket[];
}

export function AgingDonut({ buckets }: AgingDonutProps) {
  const totalDebt = useMemo(() => {
    if (!buckets) return 0;
    return buckets.reduce((sum, b) => sum + b.total, 0);
  }, [buckets]);

  const totalCount = useMemo(() => {
    if (!buckets) return 0;
    return buckets.reduce((sum, b) => sum + b.count, 0);
  }, [buckets]);

  // Donut metrics
  const radius = 50;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius; // ~314.159

  const segments = useMemo(() => {
    if (totalDebt === 0 || !buckets) return [];

    let accumulatedPercentage = 0;

    const colorsMap: Record<string, string> = {
      "0-30": "var(--success)", // Success Green
      "31-60": "var(--gold)",    // Warning Gold
      "61-90": "var(--terracotta)", // Terracotta Danger
      "90+": "#702D1E",         // Dark Terracotta
    };

    return buckets
      .filter((b) => b.total > 0)
      .map((b) => {
        const percentage = b.total / totalDebt;
        const dashLength = percentage * circumference;
        const offset = -accumulatedPercentage * circumference;

        accumulatedPercentage += percentage;

        return {
          range: b.range,
          total: b.total,
          count: b.count,
          percentage: percentage * 100,
          dashArray: `${dashLength} ${circumference}`,
          dashOffset: offset,
          color: colorsMap[b.range] || "var(--olive)",
        };
      });
  }, [buckets, totalDebt, circumference]);

  return (
    <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-[var(--muted)]">
      <div className="mb-4">
        <h3 className="font-semibold text-[var(--olive)]">Antigüedad de Cuentas por Cobrar</h3>
        <p className="text-xs text-[var(--olive-light)]">
          Distribución de facturas pendientes de cobro por vencimiento (Aging)
        </p>
      </div>

      <div className="flex flex-col items-center justify-center gap-6 sm:flex-row">
        {/* SVG Donut */}
        <div className="relative h-[160px] w-[160px]">
          <svg
            viewBox="0 0 120 120"
            className="h-full w-full -rotate-90"
          >
            {/* Background circle */}
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="#f1f5f9"
              strokeWidth={strokeWidth}
            />

            {/* Segments */}
            {totalDebt > 0 ? (
              segments.map((seg, i) => (
                <circle
                  key={i}
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  strokeLinecap="round"
                  className="transition-all duration-300"
                />
              ))
            ) : (
              // If no debt, display a neutral success circle
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="var(--success-bg)"
                strokeWidth={strokeWidth}
              />
            )}
          </svg>

          {/* Center text */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[10px] uppercase tracking-wider text-[var(--olive-light)] font-semibold">
              Total por Cobrar
            </span>
            <span className="text-sm font-bold text-[var(--olive)]">
              S/ {totalDebt.toLocaleString("es-PE", { maximumFractionDigits: 0 })}
            </span>
            <span className="text-[10px] text-[var(--olive-light)]">
              {totalCount} doc.
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex-1 space-y-3">
          {buckets && buckets.map((b) => {
            const colorsMap: Record<string, string> = {
              "0-30": "bg-[var(--success)]",
              "31-60": "bg-[var(--gold)]",
              "61-90": "bg-[var(--terracotta)]",
              "90+": "bg-[#702D1E]",
            };
            const colorClass = colorsMap[b.range] || "bg-[var(--olive)]";
            const percent = totalDebt > 0 ? (b.total / totalDebt) * 100 : 0;

            return (
              <div key={b.range} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${colorClass}`} />
                  <span className="font-semibold text-[var(--olive-mid)]">
                    {b.range === "90+" ? "Más de 90" : `De ${b.range}`} días
                  </span>
                  <span className="text-[var(--olive-light)]">
                    ({b.count} {b.count === 1 ? "factura" : "facturas"})
                  </span>
                </div>
                <div className="text-right">
                  <span className="font-bold text-[var(--olive)]">
                    S/ {b.total.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                  </span>
                  <span className="ml-2 text-[10px] font-medium text-[var(--olive-light)]">
                    {percent.toFixed(0)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
