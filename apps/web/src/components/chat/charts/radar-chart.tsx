"use client";

import { useMemo } from "react";
import { Radar } from "react-chartjs-2";
import "./chart-config";
import { VizCardWrapper } from "./viz-card-wrapper";
import { type VizData, resolveField } from "./types";
import { getThemeColors, BASE_OPTIONS } from "./chart-config";

export function RadarChart({ data: card }: { data: VizData }) {
  const cfg = card.config;
  const labelField = (cfg.label_field ?? "label") as string;
  const rawValueField = (cfg.value_field ?? "value") as string;

  const chartData = useMemo(() => {
    const rows = card.data ?? [];
    const valueField = resolveField(rows, rawValueField);
    const colors = getThemeColors();

    return {
      labels: rows.map((r) => String(r[labelField] ?? "")),
      datasets: [
        {
          data: rows.map((r) => Number(r[valueField]) || 0),
          backgroundColor: colors.lime + "30",
          borderColor: colors.lime,
          borderWidth: 2,
          pointBackgroundColor: colors.olive,
          pointBorderColor: "#fff",
          pointBorderWidth: 2,
          pointRadius: 4,
        },
      ],
    };
  }, [card.data, labelField, rawValueField]);

  const options = useMemo(() => {
    const colors = getThemeColors();
    return {
      ...BASE_OPTIONS,
      scales: {
        r: {
          grid: { color: colors.border + "40" },
          angleLines: { color: colors.border + "40" },
          pointLabels: { color: colors.muted, font: { size: 10 } },
          ticks: { display: false },
        },
      },
    };
  }, []);

  return (
    <VizCardWrapper title={card.title}>
      <div style={{ height: 220 }}>
        <Radar data={chartData} options={options} />
      </div>
    </VizCardWrapper>
  );
}
