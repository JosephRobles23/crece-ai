"use client";

import { useState } from "react";

const TOOL_LABELS: Record<string, string> = {
  render_kpi_card: "Generando indicador",
  render_bar_chart: "Generando gráfico de barras",
  render_line_chart: "Generando gráfico de líneas",
  render_donut_chart: "Generando gráfico de dona",
  render_data_table: "Generando tabla de datos",
  cashflow_query: "Consultando flujo de caja",
  cashflow_alert: "Verificando alertas de caja",
  aging_query: "Consultando antigüedad de cartera",
  sync_sire: "Sincronizando con SUNAT SIRE",
  match_detail: "Analizando detalle de match",
};

export function ToolCallDisplay({
  toolName,
  args,
  result,
}: {
  toolName: string;
  args: Record<string, unknown>;
  result?: unknown;
}) {
  const [open, setOpen] = useState(false);
  const label = TOOL_LABELS[toolName] ?? toolName;
  const isDone = result !== undefined;

  return (
    <div className="my-1 rounded-lg border border-[var(--border)] bg-white/60 overflow-hidden text-xs">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-3 py-1.5 text-left transition-colors hover:bg-black/[0.02]"
      >
        <span className="shrink-0 text-[var(--olive-light)]">
          {isDone ? (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="animate-spin" style={{ animationDuration: "1.5s" }}>
              <path d="M21 12a9 9 0 1 1-6.219-8.56" />
            </svg>
          )}
        </span>
        <span className="flex-1 font-medium text-[var(--olive-mid)] truncate">
          {label}
        </span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--olive-light)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 transition-transform duration-200 ${open ? "rotate-90" : ""}`}
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>

      {open && (
        <div className="border-t border-[var(--border)] px-3 py-2">
          <pre className="text-[10px] text-[var(--olive-light)] whitespace-pre-wrap break-all font-mono leading-relaxed">
            {JSON.stringify(args, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
