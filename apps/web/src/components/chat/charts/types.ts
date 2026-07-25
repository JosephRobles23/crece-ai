export interface VizData {
  type: string;
  title: string;
  config: Record<string, unknown>;
  data: Record<string, unknown>[];
  layout?: string;
  widgets?: VizData[];
}

export function fmtNumber(val: number, format?: string) {
  if (format === "currency")
    return `S/ ${val.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (format === "percent") return `${val.toFixed(1)}%`;
  return val.toLocaleString("es-PE");
}

export function resolveField(rows: Record<string, unknown>[], field: string): string {
  if (rows.length === 0) return field;
  if (rows[0][field] !== undefined) return field;
  const prefixes = ["sum_", "count_", "avg_", "min_", "max_"];
  for (const p of prefixes) {
    const candidate = p + field;
    if (rows[0][candidate] !== undefined) return candidate;
  }
  const keys = Object.keys(rows[0]);
  const match = keys.find((k) => k.endsWith("_" + field));
  if (match) return match;
  const numKey = keys.find((k) => typeof rows[0][k] === "number");
  return numKey ?? field;
}
