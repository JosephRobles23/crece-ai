"use client";

import type { VizData } from "./types";
import { KpiCardCompact } from "./kpi-card";
import { BarChart } from "./bar-chart";
import { LineChart } from "./line-chart";
import { DonutChart } from "./donut-chart";
import { RadarChart } from "./radar-chart";
import { DataTable } from "./data-table";

const WIDGET_RENDERERS: Record<string, React.ComponentType<{ data: VizData }>> = {
  kpi_card: KpiCardCompact,
  bar_chart: BarChart,
  line_chart: LineChart,
  donut_chart: DonutChart,
  radar_chart: RadarChart,
  data_table: DataTable,
};

function KpisWithChart({ widgets }: { widgets: VizData[] }) {
  const kpis = widgets.filter((w) => w.type === "kpi_card");
  const charts = widgets.filter((w) => w.type !== "kpi_card");

  return (
    <div className="space-y-3">
      {kpis.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {kpis.map((kpi, i) => (
            <div key={i} className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2.5">
              <KpiCardCompact data={kpi} />
            </div>
          ))}
        </div>
      )}
      {charts.map((chart, i) => {
        const Renderer = WIDGET_RENDERERS[chart.type];
        if (!Renderer) return null;
        return (
          <div key={i} className="[&>div]:my-0 [&>div]:shadow-none [&>div]:border-0 [&>div]:p-0">
            <Renderer data={chart} />
          </div>
        );
      })}
    </div>
  );
}

function GridLayout({ widgets }: { widgets: VizData[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {widgets.map((widget, i) => {
        const Renderer = WIDGET_RENDERERS[widget.type];
        if (!Renderer) return null;
        return <Renderer key={i} data={widget} />;
      })}
    </div>
  );
}

export function Dashboard({ data: card }: { data: VizData }) {
  const widgets = card.widgets ?? [];
  if (widgets.length === 0) return null;

  const layout = (card.layout ?? "kpis-with-chart") as string;

  return (
    <div className="my-2 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">{card.title}</p>
      {layout === "kpis-with-chart" ? (
        <KpisWithChart widgets={widgets} />
      ) : (
        <GridLayout widgets={widgets} />
      )}
    </div>
  );
}
