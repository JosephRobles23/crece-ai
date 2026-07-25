"use client";

/**
 * Dev harness: measures the QuerySpec step on the REAL on-device tiers.
 *
 * The offline assistant's most fragile step is "pregunta → QuerySpec": a local
 * Gemma 4 (E2B on mobile / E4B on desktop) must emit a valid declarative spec.
 * `scripts/eval-queryspec.mjs` measures that over API PROXIES — but no API
 * serves the weights we actually ship, so the true number can only be produced
 * in a browser with a GPU. This page does exactly that, through the PRODUCTION
 * pipeline (same `SPEC_SYSTEM` + `schemaPrompt`, same `parseSpec`, same
 * `executeOfflineQuery` validator) and the SAME corpus + grader the Node eval
 * uses (`@/lib/offline/queryspec-eval`), so the two can never drift.
 *
 * temperature=0 is NOT deterministic across runs, so it runs N passes and
 * reports the WORST case, not a single flattering "100%".
 *
 * Gated behind NEXT_PUBLIC_ENABLE_EVAL === "true" so it never ships in prod.
 * Isolated to a fixed eval tenant so it never touches real tenant data.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCard,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
} from "@crece/ui";
import {
  CORPUS,
  foldTally,
  gradeParsedSpec,
  type EvalTally,
  type GradeResult,
} from "@/lib/offline/queryspec-eval";
import {
  parseSpec,
  runOfflineTurn,
  schemaPrompt,
  SPEC_SYSTEM,
} from "@/lib/offline-chat";
import {
  detectCapability,
  isTierConfigured,
  runOnDevice,
  type DeviceCapability,
  type OnDeviceTier,
} from "@/lib/model-router";
import { preloadEngine } from "@/lib/ondevice";
import {
  executeOfflineQuery,
  replaceTable,
  wipeTenantDB,
  type OfflineRow,
  type QuerySpec,
} from "@/lib/offline";
import type { LoadProgress, OnDeviceChatMessage } from "@/lib/ondevice";

/** Fixed, throwaway tenant — its DB is `krece-offline-v1-1111…`, never a real one. */
const EVAL_TENANT = "11111111-1111-1111-1111-111111111111";

const TIERS: { tier: OnDeviceTier; label: string; note: string }[] = [
  { tier: "e4b", label: "E4B", note: "Escritorio · Transformers.js / WebGPU" },
  { tier: "e2b", label: "E2B", note: "Móvil · LiteRT-LM" },
];

const METRICS = [
  { key: "parsed", label: "Parseable" },
  { key: "valid", label: "Válido" },
  { key: "table", label: "Tabla" },
  { key: "semantic", label: "Semántica" },
] as const;

type MetricKey = (typeof METRICS)[number]["key"];

interface Cell {
  grade: GradeResult;
  raw: string;
}

const N = CORPUS.length;

function isFullyCorrect(g: GradeResult): boolean {
  return g.parsed && g.valid && g.table && g.semantic;
}

/** Per-pass tallies from the grid (grid[qIndex][passIndex]). */
function tallyPasses(grid: Cell[][]): EvalTally[] {
  const passCount = grid[0]?.length ?? 0;
  const out: EvalTally[] = [];
  for (let p = 0; p < passCount; p++) {
    let t: EvalTally = { parsed: 0, valid: 0, table: 0, semantic: 0 };
    for (let i = 0; i < grid.length; i++) {
      const cell = grid[i]?.[p];
      if (cell) t = foldTally(t, cell.grade);
    }
    out.push(t);
  }
  return out;
}

function aggregate(perPass: EvalTally[]): { worst: EvalTally; avg: EvalTally } {
  const worst: EvalTally = { parsed: N, valid: N, table: N, semantic: N };
  const avg: EvalTally = { parsed: 0, valid: 0, table: 0, semantic: 0 };
  if (!perPass.length) {
    return { worst: { parsed: 0, valid: 0, table: 0, semantic: 0 }, avg };
  }
  for (const m of METRICS) {
    worst[m.key] = Math.min(...perPass.map((t) => t[m.key]));
    avg[m.key] = perPass.reduce((s, t) => s + t[m.key], 0) / perPass.length;
  }
  return { worst, avg };
}

/** Background colour for a metric cell by its percentage. */
function pctBg(count: number): string {
  const pct = (count / N) * 100;
  if (pct >= 95) return "var(--success-bg)";
  if (pct >= 80) return "var(--gold-bg)";
  return "var(--terracotta-bg)";
}
function pctFg(count: number): string {
  const pct = (count / N) * 100;
  if (pct >= 95) return "var(--success)";
  if (pct >= 80) return "var(--gold)";
  return "var(--terracotta)";
}

/** A few realistic rows so the optional end-to-end smoke has something to read. */
const SAMPLE_COMPROBANTES: OfflineRow[] = [
  { id: "c1", periodo: "202606", tipo_cp: "01", ruc_contraparte: "20512345678", razon_social_contraparte: "Proveedor A SAC", base_imponible: 1000, igv: 180, total: 1180, moneda: "PEN", estado_tesorito: "PENDIENTE", fecha_emision: "2026-06-05" },
  { id: "c2", periodo: "202606", tipo_cp: "01", ruc_contraparte: "20512345678", razon_social_contraparte: "Proveedor A SAC", base_imponible: 2000, igv: 360, total: 2360, moneda: "PEN", estado_tesorito: "PENDIENTE", fecha_emision: "2026-06-10" },
  { id: "c3", periodo: "202606", tipo_cp: "01", ruc_contraparte: "20698765432", razon_social_contraparte: "Proveedor B EIRL", base_imponible: 500, igv: 90, total: 590, moneda: "PEN", estado_tesorito: "SUGERIDO", fecha_emision: "2026-06-12" },
];

type Phase = "idle" | "loading" | "running" | "done" | "error";

export default function QuerySpecEvalPage() {
  const enabled = process.env.NEXT_PUBLIC_ENABLE_EVAL === "true";

  const [cap, setCap] = useState<DeviceCapability | null>(null);
  const [tier, setTier] = useState<OnDeviceTier>("e4b");
  const [passes, setPasses] = useState(3);

  const [phase, setPhase] = useState<Phase>("idle");
  const [load, setLoad] = useState<LoadProgress | null>(null);
  const [progress, setProgress] = useState("");
  const [grid, setGrid] = useState<Cell[][]>([]);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Optional qualitative smoke (full offline turn over seeded data).
  const [smokeQ, setSmokeQ] = useState("¿cuánto le debo a mis proveedores en total?");
  const [smokeOut, setSmokeOut] = useState("");
  const [smokeBusy, setSmokeBusy] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    detectCapability().then((c) => {
      if (!alive) return;
      setCap(c);
      // Default to the best runnable tier if there is one.
      const runnable = c.supportedTiers.find((t) => isTierConfigured(t));
      if (runnable) setTier(runnable);
    });
    return () => {
      alive = false;
    };
  }, [enabled]);

  const canRun = useCallback(
    (t: OnDeviceTier) =>
      (cap?.supportedTiers.includes(t) ?? false) && isTierConfigured(t),
    [cap],
  );

  const run = useCallback(async () => {
    setError(null);
    setLoad(null);
    setGrid(CORPUS.map(() => []));
    setPhase("loading");
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await preloadEngine(tier, (p) => setLoad(p));
      setPhase("running");

      const system = `${SPEC_SYSTEM}\n\n${schemaPrompt()}`;
      const validate = (s: QuerySpec) => executeOfflineQuery(s, EVAL_TENANT);
      const g: Cell[][] = CORPUS.map(() => []);

      for (let p = 0; p < passes; p++) {
        for (let i = 0; i < N; i++) {
          if (controller.signal.aborted) {
            throw new DOMException("cancelado", "AbortError");
          }
          const item = CORPUS[i];
          setProgress(`Pasada ${p + 1}/${passes} · pregunta ${i + 1}/${N}`);

          const messages: OnDeviceChatMessage[] = [
            { role: "system", content: system },
            { role: "user", content: item.q },
          ];

          let raw = "";
          try {
            raw = await runOnDevice(tier, messages, {
              temperature: 0,
              maxTokens: 512,
              signal: controller.signal,
            });
          } catch (e) {
            if (controller.signal.aborted) throw e;
            // A generation failure is a failed cell, surfaced in the detail.
            raw = `[error del motor] ${e instanceof Error ? e.message : String(e)}`;
          }

          const spec = parseSpec(raw);
          const grade = await gradeParsedSpec(item, spec, validate, raw);
          g[i] = [...g[i], { grade, raw }];
          setGrid(g.map((row) => row.slice()));
        }
      }
      setProgress("");
      setPhase("done");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setProgress("");
        setPhase("idle");
        return;
      }
      setError(e instanceof Error ? e.message : String(e));
      setPhase("error");
    }
  }, [passes, tier]);

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  const runSmoke = useCallback(async () => {
    setSmokeBusy(true);
    setSmokeOut("");
    try {
      const now = new Date().toISOString();
      await replaceTable(EVAL_TENANT, "comprobantes", SAMPLE_COMPROBANTES, {
        syncedAt: now,
        truncated: false,
      });
      const answer = await runOfflineTurn({
        question: smokeQ,
        tenantId: EVAL_TENANT,
        tier,
        onToken: (chunk) => setSmokeOut((s) => s + chunk),
      });
      setSmokeOut(answer);
    } catch (e) {
      setSmokeOut(`⚠️ ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSmokeBusy(false);
    }
  }, [smokeQ, tier]);

  const wipe = useCallback(async () => {
    await wipeTenantDB(EVAL_TENANT);
    setSmokeOut("Datos de prueba borrados.");
  }, []);

  if (!enabled) {
    return (
      <main className="mx-auto max-w-2xl p-8">
        <AlertCard
          variant="warning"
          icon="🔒"
          title="Harness deshabilitado"
          description="Definí NEXT_PUBLIC_ENABLE_EVAL=true en .env.local para habilitar esta página de evaluación. No se incluye en producción."
        />
      </main>
    );
  }

  const busy = phase === "loading" || phase === "running";
  const perPass = tallyPasses(grid);
  const { worst, avg } = aggregate(perPass);
  const donePasses = perPass.length;

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6 md:p-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold" style={{ color: "var(--olive)" }}>
          Eval QuerySpec on-device
        </h1>
        <p className="text-sm" style={{ color: "var(--olive-mid)" }}>
          Mide el paso «pregunta → QuerySpec» con el modelo local real (E2B/E4B),
          por el pipeline de producción y el mismo corpus del eval de Node.
        </p>
      </header>

      <AlertCard
        variant="info"
        icon="ℹ️"
        title="Números reales, no proxies"
        description="Esta corrida usa los pesos que se despliegan en el dispositivo. La primera vez descarga ~2 GB (luego queda en cache del navegador). temperature=0 no es determinista: por eso N pasadas y se reporta el PEOR caso."
      />

      {/* --- Configuración --- */}
      <Card>
        <CardHeader>
          <CardTitle>Configuración</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide" style={{ color: "var(--olive-mid)" }}>
              Tier
            </p>
            <div className="flex flex-wrap gap-2">
              {TIERS.map(({ tier: t, label, note }) => {
                const ok = canRun(t);
                const selected = tier === t;
                const viable = cap?.supportedTiers.includes(t) ?? false;
                const reason = !isTierConfigured(t)
                  ? "sin pesos configurados (env)"
                  : !viable
                    ? (cap?.reason ?? "hardware no viable")
                    : note;
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={!ok || busy}
                    onClick={() => setTier(t)}
                    className={cn(
                      "rounded-[12px] border px-4 py-3 text-left transition",
                      "disabled:cursor-not-allowed disabled:opacity-50",
                    )}
                    style={{
                      borderColor: selected ? "var(--olive)" : "var(--muted)",
                      background: selected ? "var(--lime)" : "transparent",
                      minWidth: 200,
                    }}
                  >
                    <span className="block font-medium" style={{ color: "var(--olive)" }}>
                      {label}
                    </span>
                    <span className="block text-xs" style={{ color: "var(--olive-mid)" }}>
                      {reason}
                    </span>
                  </button>
                );
              })}
            </div>
            {cap && (
              <p className="mt-2 text-xs" style={{ color: "var(--olive-mid)" }}>
                Dispositivo: {cap.reason}
                {cap.isMobile ? " · móvil" : " · escritorio"}
              </p>
            )}
          </div>

          <div className="flex items-end gap-4">
            <label className="text-sm" style={{ color: "var(--olive-mid)" }}>
              <span className="mb-1 block text-xs font-medium uppercase tracking-wide">
                Pasadas
              </span>
              <input
                type="number"
                min={1}
                max={10}
                value={passes}
                disabled={busy}
                onChange={(e) =>
                  setPasses(Math.max(1, Math.min(10, Number(e.target.value) || 1)))
                }
                className="w-24 rounded-[8px] border px-3 py-2"
                style={{ borderColor: "var(--muted)" }}
              />
            </label>

            {busy ? (
              <Button variant="secondary" onClick={cancel}>
                Cancelar
              </Button>
            ) : (
              <Button onClick={run} disabled={!canRun(tier)}>
                Correr eval
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* --- Progreso de carga --- */}
      {phase === "loading" && (
        <Card>
          <CardContent className="space-y-2 pt-6">
            <p className="text-sm font-medium" style={{ color: "var(--olive)" }}>
              {load?.message ?? "Cargando motor…"}
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: "var(--muted)" }}>
              <div
                className={cn("h-full rounded-full transition-all", load?.progress == null && "animate-pulse")}
                style={{
                  width: load?.progress != null ? `${Math.round(load.progress * 100)}%` : "100%",
                  background: "var(--olive)",
                }}
              />
            </div>
            <p className="text-xs" style={{ color: "var(--olive-mid)" }}>
              Etapa: {load?.stage ?? "…"}
              {load?.progress != null ? ` · ${Math.round(load.progress * 100)}%` : ""}
            </p>
          </CardContent>
        </Card>
      )}

      {phase === "running" && (
        <p className="text-sm" style={{ color: "var(--olive-mid)" }}>
          {progress}
        </p>
      )}

      {error && (
        <AlertCard variant="danger" icon="⚠️" title="Error en la corrida" description={error} />
      )}

      {/* --- Métricas --- */}
      {donePasses > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              Métricas {phase === "done" ? "" : "(en progreso)"} · {tier.toUpperCase()}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr style={{ color: "var(--olive-mid)" }}>
                    <th className="px-3 py-2 text-left font-medium">Pasada</th>
                    {METRICS.map((m) => (
                      <th key={m.key} className="px-3 py-2 text-right font-medium">
                        {m.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {perPass.map((t, p) => (
                    <tr key={p} style={{ borderTop: "1px solid var(--muted)" }}>
                      <td className="px-3 py-2" style={{ color: "var(--olive)" }}>
                        #{p + 1}
                      </td>
                      {METRICS.map((m) => (
                        <MetricTd key={m.key} count={t[m.key]} />
                      ))}
                    </tr>
                  ))}
                  <tr style={{ borderTop: "2px solid var(--olive)" }}>
                    <td className="px-3 py-2 font-semibold" style={{ color: "var(--olive)" }}>
                      Peor caso
                    </td>
                    {METRICS.map((m) => (
                      <MetricTd key={m.key} count={worst[m.key]} strong />
                    ))}
                  </tr>
                  <tr>
                    <td className="px-3 py-2" style={{ color: "var(--olive-mid)" }}>
                      Promedio
                    </td>
                    {METRICS.map((m) => (
                      <td key={m.key} className="px-3 py-2 text-right" style={{ color: "var(--olive-mid)" }}>
                        {avg[m.key].toFixed(1)}/{N} ({Math.round((avg[m.key] / N) * 100)}%)
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* --- Detalle por pregunta --- */}
      {donePasses > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Detalle por pregunta</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {CORPUS.map((item, i) => {
              const cells = grid[i] ?? [];
              const failures = cells.filter((c) => !isFullyCorrect(c.grade));
              return (
                <div key={i} className="rounded-[10px] p-3" style={{ background: "var(--muted)" }}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm" style={{ color: "var(--olive)" }}>
                      {item.q}
                      {item.table === null && (
                        <span className="ml-2 text-xs" style={{ color: "var(--olive-mid)" }}>
                          (debe rechazar)
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 gap-1">
                      {cells.map((c, p) => (
                        <Badge key={p} variant={isFullyCorrect(c.grade) ? "success" : "terracotta"}>
                          {isFullyCorrect(c.grade) ? "✓" : "✗"}
                        </Badge>
                      ))}
                    </span>
                  </div>
                  {failures.length > 0 && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs" style={{ color: "var(--terracotta)" }}>
                        {failures.length} fallo(s) — ver detalle
                      </summary>
                      <ul className="mt-1 space-y-1">
                        {failures.map((c, k) => (
                          <li key={k} className="text-xs" style={{ color: "var(--olive-mid)" }}>
                            <span style={{ color: "var(--terracotta)" }}>{c.grade.failure}</span>
                            {c.raw && (
                              <pre className="mt-1 overflow-x-auto whitespace-pre-wrap rounded bg-white/50 p-2">
                                {c.raw.slice(0, 300)}
                              </pre>
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* --- Smoke cualitativo opcional --- */}
      <Card>
        <CardHeader>
          <CardTitle>Prueba cualitativa (opcional)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs" style={{ color: "var(--olive-mid)" }}>
            Corre un turno offline COMPLETO (spec → consulta → respuesta redactada)
            sobre unas filas de prueba sembradas en el tenant de eval. No mide
            fiabilidad; sirve para ver de un vistazo si la respuesta tiene sentido.
          </p>
          <input
            type="text"
            value={smokeQ}
            disabled={smokeBusy}
            onChange={(e) => setSmokeQ(e.target.value)}
            className="w-full rounded-[8px] border px-3 py-2 text-sm"
            style={{ borderColor: "var(--muted)" }}
          />
          <div className="flex gap-2">
            <Button onClick={runSmoke} disabled={smokeBusy || !canRun(tier)}>
              {smokeBusy ? "Ejecutando…" : "Probar respuesta completa"}
            </Button>
            <Button variant="secondary" onClick={wipe} disabled={smokeBusy}>
              Limpiar datos de prueba
            </Button>
          </div>
          {smokeOut && (
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-[8px] p-3 text-sm" style={{ background: "var(--muted)", color: "var(--olive)" }}>
              {smokeOut}
            </pre>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

function MetricTd({ count, strong }: { count: number; strong?: boolean }) {
  const pct = Math.round((count / N) * 100);
  return (
    <td className="px-3 py-2 text-right">
      <span
        className={cn("inline-block rounded-[6px] px-2 py-0.5", strong && "font-semibold")}
        style={{ background: pctBg(count), color: pctFg(count) }}
      >
        {count}/{N} ({pct}%)
      </span>
    </td>
  );
}
