"use client";

import { VizCardWrapper } from "./viz-card-wrapper";
import { type VizData, fmtNumber } from "./types";

export function DataTable({ data: card }: { data: VizData }) {
  const cfg = card.config;
  const columns: { field: string; label: string; format?: string }[] =
    (cfg.columns as { field: string; label: string; format?: string }[] | undefined) ??
    Object.keys(card.data?.[0] ?? {}).map((k) => ({ field: k, label: k }));
  const rows = card.data ?? [];
  return (
    <VizCardWrapper title={card.title}>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--border)]">
              {columns.map((col) => (
                <th key={col.field} className="px-2 py-1.5 text-left font-semibold text-[var(--muted-foreground)]">{col.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 50).map((row, ri) => (
              <tr key={ri} className="border-b border-[var(--border)]/50">
                {columns.map((col) => {
                  const val = row[col.field];
                  let display = String(val ?? "—");
                  if (col.format === "currency" && typeof val === "number") display = fmtNumber(val, "currency");
                  else if (col.format === "date" && typeof val === "string") display = val.slice(0, 10);
                  else if (col.format === "number" && typeof val === "number") display = fmtNumber(val, "number");
                  return <td key={col.field} className="px-2 py-1.5 text-[var(--foreground)]">{display}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length > 50 && (
          <p className="mt-2 text-center text-[10px] text-[var(--muted-foreground)]">Mostrando 50 de {rows.length} registros</p>
        )}
      </div>
    </VizCardWrapper>
  );
}
