/**
 * Offline assistant turn.
 *
 * A deliberately reduced mode. Online, `/api/chat` runs the full supervisor
 * with 15 tools, pgvector memory and traces. With no network none of that is
 * reachable, so this does the one thing that *is* possible on-device:
 *
 *   pregunta → QuerySpec (modelo local) → IndexedDB → respuesta redactada
 *
 * That is the controlled query builder pattern applied client-side: the model
 * never writes SQL, it emits the same declarative spec the server validates,
 * and `executeOfflineQuery` runs it against the local mirror.
 *
 * What it cannot do, and says so instead of guessing: anything needing the
 * network (SIRE, OCR, bank import) and anything that writes (confirming a
 * reconciliation stays online + human, per the product's trust guarantee).
 */

import {
  ALLOWED_COLUMNS,
  OfflineDataIncompleteError,
  SYNCED_TABLES,
  executeOfflineQuery,
  getOfflineStatus,
  type QuerySpec,
} from "./offline";
import { runOnDevice } from "./model-router";
import type { OnDeviceChatMessage, OnDeviceTier } from "./ondevice";

export class OfflineChatUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OfflineChatUnavailableError";
  }
}

export function schemaPrompt(): string {
  // The label is kept out of the identifier's line position on purpose: with
  // `- bank_movements (Movimientos bancarios): ...` the eval showed models
  // copying the Spanish label into `table`. Naming the field explicitly and
  // pushing the label to a comment removed that confusion.
  const tables = SYNCED_TABLES.map((t) => {
    const cols = [...(ALLOWED_COLUMNS[t.table] ?? [])].join(", ");
    return `  table: "${t.table}"   // ${t.label}\n    columnas: ${cols}`;
  }).join("\n");

  return `Tablas disponibles (usa EXACTAMENTE el valor de table, en inglés):\n${tables}`;
}

export const SPEC_SYSTEM = `Eres el motor de consultas de Crece, un sistema contable peruano.
Traduces la pregunta del usuario a UNA consulta declarativa en JSON. No escribes SQL.

Responde ÚNICAMENTE con un objeto JSON, sin texto alrededor y sin bloques de código:
{
  "table": "<nombre de tabla>",
  "filters": [{"column": "<col>", "op": "eq|neq|gt|gte|lt|lte|in_|like|ilike", "value": <valor>}],
  "group_by": ["<col>"],
  "aggregate": {"column": "<col>", "fn": "sum|count|avg|min|max"},
  "order_by": "<col>",
  "order_desc": true,
  "limit": 50
}
Omite las claves que no apliquen. Usa solo tablas y columnas de la lista.

Sobre "aggregate":
- Para un total único, usa "aggregate" SIN "group_by" y SIN "order_by".
  Ejemplo — cuánto debo en total:
  {"table":"comprobantes","aggregate":{"column":"total","fn":"sum"}}
- Solo si usas "group_by" puedes ordenar por el resultado, y entonces
  "order_by" es "<fn>_<column>" completo, nunca la función sola.
  Ejemplo — total comprado por proveedor, de mayor a menor:
  {"table":"comprobantes","group_by":["ruc_contraparte"],
   "aggregate":{"column":"total","fn":"sum"},"order_by":"sum_total","order_desc":true,"limit":10}

Responde exactamente {"error":"fuera_de_alcance"} —sin consulta— cuando la
petición sea de alguno de estos tipos, porque solo puedes LEER datos locales:
- Modificar algo: confirmar, aprobar, rechazar, registrar, editar, borrar,
  enviar. En particular, confirmar una conciliación exige revisión humana.
- Requerir internet: sincronizar con SUNAT o SIRE, leer una foto o comprobante
  con OCR, importar un estado de cuenta.
- Pedir datos que no estén en las tablas listadas.`;

const ANSWER_SYSTEM = `Eres el asistente financiero de Crece. Respondes en español peruano,
claro y breve, a un dueño de PYME. Te dan la pregunta y los datos ya consultados.
Resume los datos y responde. No inventes cifras que no estén en los datos.
Estás sin conexión: los datos pueden estar desactualizados. No prometas acciones
que requieran internet.`;

/** Pulls the first JSON object out of a model response. */
export function parseSpec(raw: string): QuerySpec | { error: string } | null {
  let text = raw.trim();
  if (text.startsWith("```")) {
    text = text.replace(/^```[a-z]*\n?/i, "").replace(/```\s*$/, "").trim();
  }
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** Compact table rendering so a small model has little room to hallucinate. */
function renderRows(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "(sin resultados)";
  const shown = rows.slice(0, 40);
  const cols = Object.keys(shown[0]);
  const lines = shown.map((r) =>
    cols.map((c) => `${c}=${r[c] ?? "—"}`).join(" | "),
  );
  const more = rows.length > shown.length ? `\n… y ${rows.length - shown.length} filas más` : "";
  return lines.join("\n") + more;
}

function formatSyncedAt(iso: string | null): string {
  if (!iso) return "nunca sincronizado";
  return new Date(iso).toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export interface OfflineTurnOptions {
  question: string;
  tenantId: string;
  tier: OnDeviceTier;
  signal?: AbortSignal;
  /** Streams the user-facing answer as it is produced. */
  onToken?: (chunk: string) => void;
}

/**
 * Runs one offline turn and returns the full answer text.
 * Tokens are streamed through `onToken` as they arrive.
 */
export async function runOfflineTurn(options: OfflineTurnOptions): Promise<string> {
  const { question, tenantId, tier, signal, onToken } = options;

  const status = await getOfflineStatus(tenantId);
  if (!status.hasData) {
    throw new OfflineChatUnavailableError(
      "No hay datos guardados en este dispositivo. Conéctate y usa " +
        "Configuración → Datos para consultas sin conexión para descargarlos.",
    );
  }

  // --- 1. Question → QuerySpec ---------------------------------------------
  const specMessages: OnDeviceChatMessage[] = [
    { role: "system", content: `${SPEC_SYSTEM}\n\n${schemaPrompt()}` },
    { role: "user", content: question },
  ];

  const rawSpec = await runOnDevice(tier, specMessages, {
    signal,
    temperature: 0,
    maxTokens: 512,
  });

  const parsed = parseSpec(rawSpec);
  if (!parsed) {
    throw new OfflineChatUnavailableError(
      "No pude interpretar tu pregunta con el modelo local. Intenta con algo " +
        "más concreto, por ejemplo: «¿cuántos comprobantes pendientes tengo?»",
    );
  }
  if ("error" in parsed) {
    throw new OfflineChatUnavailableError(
      "Sin conexión solo puedo consultar comprobantes, movimientos bancarios, " +
        "conciliaciones y contactos ya guardados en este dispositivo.",
    );
  }

  // --- 2. Run it against the local mirror ----------------------------------
  let rows: Record<string, unknown>[];
  let syncedAt: string | null;
  let truncated: boolean;
  try {
    const result = await executeOfflineQuery(parsed, tenantId);
    rows = result.rows;
    syncedAt = result.meta.syncedAt;
    truncated = result.meta.truncated;
  } catch (e) {
    if (e instanceof OfflineDataIncompleteError) {
      // Surfaced verbatim: refusing a wrong total is the correct behaviour.
      throw new OfflineChatUnavailableError(e.message);
    }
    throw new OfflineChatUnavailableError(
      e instanceof Error ? e.message : "No pude ejecutar la consulta local",
    );
  }

  // --- 3. Rows → written answer --------------------------------------------
  const context = [
    `Pregunta: ${question}`,
    `Consulta ejecutada: ${JSON.stringify(parsed)}`,
    `Datos (actualizados al ${formatSyncedAt(syncedAt)}):`,
    renderRows(rows),
    truncated
      ? "AVISO: la copia local de esta tabla es parcial; no afirmes que es el total."
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const answerMessages: OnDeviceChatMessage[] = [
    { role: "system", content: ANSWER_SYSTEM },
    { role: "user", content: context },
  ];

  let streamed = "";
  const answer = await runOnDevice(tier, answerMessages, {
    signal,
    temperature: 0.3,
    maxTokens: 800,
    onToken: (chunk, done) => {
      if (done || !chunk) return;
      streamed += chunk;
      onToken?.(chunk);
    },
  });

  return answer || streamed;
}
