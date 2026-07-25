"use client";

import { useMemo } from "react";
import { Line } from "react-chartjs-2";
import "./chart-config";
import { VizCardWrapper } from "./viz-card-wrapper";
import { type VizData, resolveField } from "./types";
import { getThemeColors, BASE_OPTIONS } from "./chart-config";

export function LineChart({ data: card }: { data: VizData }) {
  const cfg = card.config;
  const xField = (cfg.x_field ?? "x") as string;
  const rawYField = (cfg.y_field ?? "y") as string;

  const chartData = useMemo(() => {
    const rows = card.data ?? [];
    const yField = resolveField(rows, rawYField);
    const colors = getThemeColors();

    return {
      labels: rows.map((r) => String(r[xField] ?? "")),
      datasets: [
        {
          data: rows.map((r) => Number(r[yField]) || 0),
          borderColor: colors.olive,
          backgroundColor: colors.olive + "18",
          fill: true,
          tension: 0.3,
          pointBackgroundColor: colors.olive,
          pointBorderColor: "#fff",
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
      ],
    };
  }, [card.data, xField, rawYField]);

  const options = useMemo(() => {
    const colors = getThemeColors();
    return {
      ...BASE_OPTIONS,
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: colors.muted, font: { size: 10 } },
        },
        y: {
          grid: { color: colors.border + "40" },
          ticks: { color: colors.muted, font: { size: 10 } },
        },
      },
    };
  }, []);

  return (
    <VizCardWrapper title={card.title}>
      <div style={{ height: 200 }}>
        <Line data={chartData} options={options} />
      </div>
    </VizCardWrapper>
  );
}
