"use client";

import { VizCardWrapper } from "./viz-card-wrapper";
import { type VizData, fmtNumber, resolveField } from "./types";

export function KpiCard({ data: card }: { data: VizData }) {
  const cfg = card.config;
  const rawValueField = (cfg.value_field ?? "value") as string;
  const valueField = resolveField(card.data ?? [], rawValueField);
  const format = (cfg.format ?? "number") as string;
  const raw = card.data?.[0]?.[valueField];
  const value = typeof raw === "number" ? raw : Number(raw) || 0;
  return (
    <VizCardWrapper title={card.title}>
      <p className="text-3xl font-bold text-[var(--foreground)]">{fmtNumber(value, format)}</p>
      {card.data.length > 1 && (
        <p className="mt-1 text-xs text-[var(--muted-foreground)]">{card.data.length} registros</p>
      )}
    </VizCardWrapper>
  );
}

export function KpiCardCompact({ data: card }: { data: VizData }) {
  const cfg = card.config;
  const rawValueField = (cfg.value_field ?? "value") as string;
  const valueField = resolveField(card.data ?? [], rawValueField);
  const format = (cfg.format ?? "number") as string;
  const raw = card.data?.[0]?.[valueField];
  const value = typeof raw === "number" ? raw : Number(raw) || 0;
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">{card.title}</p>
      <p className="text-xl font-bold text-[var(--foreground)]">{fmtNumber(value, format)}</p>
    </div>
  );
}
