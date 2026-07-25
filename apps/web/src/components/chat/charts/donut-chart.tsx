"use client";

import { useMemo } from "react";
import { Doughnut } from "react-chartjs-2";
import "./chart-config";
import { VizCardWrapper } from "./viz-card-wrapper";
import { type VizData, fmtNumber, resolveField } from "./types";
import { resolvedPalette, BASE_OPTIONS } from "./chart-config";

export function DonutChart({ data: card }: { data: VizData }) {
  const cfg = card.config;
  const labelField = (cfg.label_field ?? "label") as string;
  const rawValueField = (cfg.value_field ?? "value") as string;
  const valueField = resolveField(card.data ?? [], rawValueField);

  const { chartData, segments, total } = useMemo(() => {
    const rows = (card.data ?? []).filter((r) => Number(r[valueField]) > 0);
    const total = rows.reduce((s, r) => s + (Number(r[valueField]) || 0), 0);
    const colors = resolvedPalette(rows.length);

    const segments = rows.map((r, i) => ({
      label: String(r[labelField] ?? ""),
      value: Number(r[valueField]) || 0,
      pct: total > 0 ? ((Number(r[valueField]) || 0) / total) * 100 : 0,
      color: colors[i],
    }));

    return {
      chartData: {
        labels: segments.map((s) => s.label),
        datasets: [
          {
            data: segments.map((s) => s.value),
            backgroundColor: colors,
            borderWidth: 2,
            borderColor: "#fff",
          },
        ],
      },
      segments,
      total,
    };
  }, [card.data, labelField, valueField]);

  const options = useMemo(
    () => ({
      ...BASE_OPTIONS,
      cutout: "65%",
      plugins: {
        ...BASE_OPTIONS.plugins,
        legend: { display: false },
      },
    }),
    [],
  );

  return (
    <VizCardWrapper title={card.title}>
      <div className="flex items-center gap-4">
        <div className="relative h-[120px] w-[120px] shrink-0">
          <Doughnut data={chartData} options={options} />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="text-xs font-bold text-[var(--foreground)]">{fmtNumber(total, "number")}</span>
          </div>
        </div>
        <div className="flex-1 space-y-1.5">
          {segments.map((seg, i) => (
            <div key={i} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: seg.color }} />
                <span className="text-[var(--muted-foreground)]">{seg.label}</span>
              </div>
              <span className="font-semibold text-[var(--foreground)]">{seg.pct.toFixed(0)}%</span>
            </div>
          ))}
        </div>
      </div>
    </VizCardWrapper>
  );
}
