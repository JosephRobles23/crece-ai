"use client";

import { useMemo, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Chart } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
  Filler,
);

type ViewMode = "diario" | "semanal" | "mensual";

interface CashflowEntry {
  date: string;
  projected: number;
  actual: number;
  category: string;
}

interface CashflowChartProps {
  entries: CashflowEntry[];
}

function getWeekKey(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  const jan1 = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - jan1.getTime()) / 86400000 + jan1.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, "0")}`;
}

function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

function formatWeekLabel(key: string): string {
  const [year, w] = key.split("-W");
  return `Sem ${parseInt(w)} · ${year.slice(2)}`;
}

function formatMonthLabel(key: string): string {
  const d = new Date(key + "-15T00:00:00");
  return d.toLocaleDateString("es-PE", { month: "short", year: "2-digit" });
}

function aggregateEntries(
  entries: CashflowEntry[],
  mode: ViewMode,
): { key: string; label: string; inflow: number; outflow: number }[] {
  const map = new Map<string, { inflow: number; outflow: number }>();

  for (const entry of entries) {
    const key =
      mode === "diario"
        ? entry.date
        : mode === "semanal"
          ? getWeekKey(entry.date)
          : getMonthKey(entry.date);

    if (!map.has(key)) map.set(key, { inflow: 0, outflow: 0 });
    const bucket = map.get(key)!;
    if (entry.category !== "VENTAS") {
      bucket.outflow += entry.actual + entry.projected;
    } else {
      bucket.inflow += entry.actual + entry.projected;
    }
  }

  const sorted = Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));

  return sorted.map(([key, val]) => {
    let label: string;
    if (mode === "diario") {
      label = new Date(key + "T00:00:00").toLocaleDateString("es-PE", {
        day: "numeric",
        month: "short",
      });
    } else if (mode === "semanal") {
      label = formatWeekLabel(key);
    } else {
      label = formatMonthLabel(key);
    }
    return { key, label, ...val };
  });
}

const VIEW_OPTIONS: { value: ViewMode; label: string }[] = [
  { value: "diario", label: "Diario" },
  { value: "semanal", label: "Semanal" },
  { value: "mensual", label: "Mensual" },
];

export function CashflowChart({ entries }: CashflowChartProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("diario");

  const chartData = useMemo(() => {
    if (!entries || entries.length === 0) return null;

    const aggregated = aggregateEntries(entries, viewMode);

    let runningBalance = 0;
    const withBalance = aggregated.map((d) => {
      runningBalance += d.inflow - d.outflow;
      return { ...d, balance: runningBalance };
    });

    const pointSize = viewMode === "diario" ? 2 : viewMode === "semanal" ? 3 : 4;

    return {
      labels: withBalance.map((d) => d.label),
      datasets: [
        {
          type: "bar" as const,
          label: "Ingresos",
          data: withBalance.map((d) => d.inflow),
          backgroundColor: "#E7FE7B",
          borderRadius: 4,
          barPercentage: viewMode === "diario" ? 0.4 : 0.6,
          categoryPercentage: 0.7,
          order: 2,
        },
        {
          type: "bar" as const,
          label: "Egresos",
          data: withBalance.map((d) => -d.outflow),
          backgroundColor: "#A35543",
          borderRadius: 4,
          barPercentage: viewMode === "diario" ? 0.4 : 0.6,
          categoryPercentage: 0.7,
          order: 2,
        },
        {
          type: "line" as const,
          label: "Saldo Acumulado",
          data: withBalance.map((d) => d.balance),
          borderColor: "#3F4633",
          backgroundColor: "rgba(63, 70, 51, 0.05)",
          borderWidth: 2,
          pointRadius: pointSize,
          pointHoverRadius: pointSize + 2,
          pointBackgroundColor: withBalance.map((d) =>
            d.balance < 0 ? "#A35543" : "#3F4633",
          ),
          pointBorderColor: "#fff",
          pointBorderWidth: 1.5,
          tension: 0.3,
          fill: false,
          order: 1,
        },
      ],
    };
  }, [entries, viewMode]);

  if (!chartData) {
    return (
      <div className="flex h-[240px] items-center justify-center rounded-xl border border-[var(--border)] bg-white text-xs text-[var(--olive-light)]">
        No hay datos disponibles para el flujo de caja.
      </div>
    );
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index" as const, intersect: false },
    plugins: {
      legend: {
        display: true,
        position: "top" as const,
        align: "end" as const,
        labels: {
          boxWidth: 8,
          boxHeight: 8,
          padding: 10,
          font: { size: 9, family: "'IBM Plex Sans', sans-serif" },
          color: "#8A9181",
          usePointStyle: true,
          pointStyle: "circle",
        },
      },
      tooltip: {
        backgroundColor: "rgba(63, 70, 51, 0.95)",
        titleFont: { size: 11, family: "'IBM Plex Sans', sans-serif" },
        bodyFont: { size: 10, family: "'IBM Plex Sans', sans-serif" },
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (ctx: any) => {
            const val = ctx.raw as number;
            const sign = val >= 0 ? "+" : "";
            return `${ctx.dataset.label}: ${sign}S/ ${Math.abs(val).toLocaleString("es-PE", { minimumFractionDigits: 2 })}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          font: { size: 8, family: "'IBM Plex Sans', sans-serif" },
          color: "#A6AC9C",
          maxRotation: 45,
          minRotation: 0,
        },
      },
      y: {
        grid: { color: "rgba(0,0,0,0.04)", drawBorder: false },
        ticks: {
          font: { size: 9, family: "'IBM Plex Sans', sans-serif" },
          color: "#A6AC9C",
          callback: (val: any) => {
            const v = val as number;
            if (v === 0) return "S/ 0";
            const sign = v > 0 ? "+" : "-";
            return `${sign} S/ ${Math.abs(v).toLocaleString("es-PE", { maximumFractionDigits: 0 })}`;
          },
        },
      },
    },
  };

  return (
    <div className="rounded-xl border border-[var(--border)] bg-white p-4">
      <div className="mb-3 flex items-start justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[var(--olive)]">Trayectoria de Caja</h3>
          <p className="text-[10px] text-[var(--olive-light)]">
            Flujo {viewMode} y saldo acumulado estimado
          </p>
        </div>
        <div className="flex overflow-hidden rounded-lg border border-[var(--border)]">
          {VIEW_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setViewMode(opt.value)}
              className={`px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                viewMode === opt.value
                  ? "bg-[var(--olive)] text-white"
                  : "bg-white text-[var(--olive-mid)] hover:bg-[var(--ivory)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <div style={{ height: 240 }}>
        <Chart type="bar" data={chartData} options={options} />
      </div>
    </div>
  );
}
