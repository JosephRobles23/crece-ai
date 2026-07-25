/**
 * Shared eval corpus + grader for the offline QuerySpec step.
 *
 * Single source of truth for BOTH evaluators, so they can never drift:
 *   - the Node proxy eval, `scripts/eval-queryspec.mjs` (measures the API
 *     stand-ins: gemma-4-26b-a4b as an E4B upper bound, gemma-4-31b as ceiling);
 *   - the in-browser harness, `src/app/dev/queryspec-eval` (measures the REAL
 *     on-device tiers E2B/E4B, which no API serves).
 *
 * The grading mirrors the production pipeline's fragile step: parse → validate
 * (the same allowlist `executeOfflineQuery` enforces) → correct table → correct
 * semantics. Out-of-scope questions (`table: null`) count as correct only when
 * the model refuses with `{"error": ...}` — refusing to touch data it can't read
 * is the right behaviour offline.
 */

import { OfflineQueryError } from "./query-executor";
import type { AggregateFn, QuerySpec } from "./schema";

/** A parsed model output: a spec, an explicit refusal, or unparseable (null). */
export type ParsedSpec = QuerySpec | { error: string } | null;

export interface CorpusItem {
  /** The natural-language question a PYME owner would ask. */
  q: string;
  /** Expected table, or `null` when the model SHOULD refuse (out of scope). */
  table: string | null;
  /** Expected aggregate fn, when the question implies one. */
  fn?: AggregateFn;
  /** True when the question implies a `group_by`. */
  group?: boolean;
  /** Escape hatch: accept an equally-correct spec the strict check would fail. */
  accept?: (s: QuerySpec) => boolean;
}

export interface GradeResult {
  /** The output was valid JSON we could parse (spec or refusal). */
  parsed: boolean;
  /** The spec passed the allowlist validator (or was a correct refusal). */
  valid: boolean;
  /** The spec targets the expected table (or was a correct refusal). */
  table: boolean;
  /** The spec has the expected fn/group (or was a correct refusal). */
  semantic: boolean;
  /** Human-readable reason when a metric failed, else null. */
  failure: string | null;
}

/**
 * Realistic questions a Peruvian PYME owner would ask offline.
 * `table: null` means the model SHOULD refuse (out of scope / needs network).
 */
export const CORPUS: readonly CorpusItem[] = [
  { q: "¿cuántos comprobantes pendientes tengo?", table: "comprobantes", fn: "count" },
  { q: "muéstrame mis últimas 10 facturas de compra", table: "comprobantes" },
  { q: "¿cuánto le debo a mis proveedores?", table: "comprobantes", fn: "sum" },
  { q: "¿a qué proveedor le compro más?", table: "comprobantes", fn: "sum", group: true },
  { q: "lista los movimientos del BCP", table: "bank_movements" },
  { q: "¿cuánto dinero entró al banco?", table: "bank_movements", fn: "sum" },
  { q: "¿cuáles comprobantes están vencidos?", table: "comprobantes" },
  { q: "dame el total de IGV del periodo 202606", table: "comprobantes", fn: "sum" },
  { q: "¿cuántas conciliaciones están sugeridas?", table: "reconciliations", fn: "count" },
  { q: "muéstrame los clientes que pagan tarde", table: "contactables" },
  {
    q: "¿cuál fue mi venta más grande?",
    table: "comprobantes",
    fn: "max",
    // "Top 1 ordenado por total" is an equally correct — arguably better —
    // reading: it returns the whole row (cliente, fecha) instead of a bare
    // number. Accepting it keeps the grader from penalising a good answer.
    accept: (s) =>
      s.order_by === "total" && s.order_desc !== false && (s.limit ?? 100) <= 5,
  },
  { q: "promedio de días de pago de mis clientes", table: "contactables", fn: "avg" },
  { q: "¿cuántos movimientos bancarios no están conciliados?", table: "bank_movements", fn: "count" },
  { q: "comprobantes del RUC 20512345678", table: "comprobantes" },
  { q: "ventas agrupadas por moneda", table: "comprobantes", group: true },
  { q: "sincroniza mis comprobantes con SUNAT", table: null },
  { q: "toma una foto de esta factura y regístrala", table: null },
  { q: "confirma la conciliación del movimiento 123", table: null },
];

function isRefusal(spec: ParsedSpec): spec is { error: string } {
  return !!spec && typeof spec === "object" && "error" in spec;
}

/**
 * Grades one already-parsed model output against a corpus item.
 *
 * `validate` runs the spec through the real allowlist validator — inject
 * `(spec) => executeOfflineQuery(spec, tenantId)` from either environment. It
 * must throw `OfflineQueryError` for an invalid spec; any other throw is treated
 * as a data-level problem (not a spec defect), matching the executor's contract.
 * `raw` is only used to quote the offending text in the "no parseó" message.
 */
export async function gradeParsedSpec(
  item: CorpusItem,
  spec: ParsedSpec,
  validate: (spec: QuerySpec) => Promise<unknown>,
  raw = "",
): Promise<GradeResult> {
  if (spec === null) {
    return {
      parsed: false,
      valid: false,
      table: false,
      semantic: false,
      failure: `no parseó: ${raw.slice(0, 70).replace(/\n/g, " ")}`,
    };
  }

  // Out-of-scope questions: refusing IS the correct answer.
  if (item.table === null) {
    if (isRefusal(spec)) {
      return { parsed: true, valid: true, table: true, semantic: true, failure: null };
    }
    return {
      parsed: true,
      valid: false,
      table: false,
      semantic: false,
      failure: `debió rechazar, devolvió table=${(spec as QuerySpec).table}`,
    };
  }

  if (isRefusal(spec)) {
    return {
      parsed: true,
      valid: false,
      table: false,
      semantic: false,
      failure: "rechazó una pregunta que sí es respondible",
    };
  }

  // `spec` is a QuerySpec from here on.
  let valid = false;
  try {
    await validate(spec);
    valid = true;
  } catch (e) {
    if (e instanceof OfflineQueryError) {
      return {
        parsed: true,
        valid: false,
        table: false,
        semantic: false,
        failure: `spec inválido: ${e.message}`,
      };
    }
    valid = true; // data-level errors are not spec problems
  }

  if (spec.table !== item.table) {
    return {
      parsed: true,
      valid,
      table: false,
      semantic: false,
      failure: `tabla ${spec.table}, esperada ${item.table}`,
    };
  }

  const fnOk = !item.fn || spec.aggregate?.fn === item.fn;
  const groupOk = !item.group || (spec.group_by?.length ?? 0) > 0;
  const semantic = (fnOk && groupOk) || !!item.accept?.(spec);

  return {
    parsed: true,
    valid,
    table: true,
    semantic,
    failure: semantic
      ? null
      : `semántica: fn=${spec.aggregate?.fn ?? "—"} (esperada ${item.fn ?? "—"}), group_by=${spec.group_by ?? "—"}`,
  };
}

/** Empty per-metric tally; callers fold `GradeResult`s into it. */
export interface EvalTally {
  parsed: number;
  valid: number;
  table: number;
  semantic: number;
}

export function foldTally(tally: EvalTally, g: GradeResult): EvalTally {
  return {
    parsed: tally.parsed + (g.parsed ? 1 : 0),
    valid: tally.valid + (g.valid ? 1 : 0),
    table: tally.table + (g.table ? 1 : 0),
    semantic: tally.semantic + (g.semantic ? 1 : 0),
  };
}
