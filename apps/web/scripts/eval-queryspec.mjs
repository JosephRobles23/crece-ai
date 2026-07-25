#!/usr/bin/env node
/**
 * Measures how reliably a model turns a natural-language question into a valid
 * QuerySpec — the fragile step in the offline assistant.
 *
 * Uses the PRODUCTION prompt (`SPEC_SYSTEM` + `schemaPrompt`), the PRODUCTION
 * parser (`parseSpec`) and the PRODUCTION validator (`executeOfflineQuery`),
 * so the number reflects the real pipeline rather than a reimplementation. The
 * corpus and grader come from `src/lib/offline/queryspec-eval.ts`, the SAME
 * module the in-browser harness uses — so the two evaluators can never drift.
 *
 * IMPORTANT CAVEAT: the tiers actually shipped on-device (Gemma 4 E2B / E4B)
 * are not served by any API — they only run in the browser. This harness can
 * therefore only measure PROXIES, which are upper bounds:
 *   - `google/gemma-4-26b-a4b-it:free` — same family, 4B ACTIVE params (MoE).
 *     Optimistic stand-in for E4B: a 26B-total MoE knows far more than a 4B
 *     dense model, so the real E4B will score at or below this.
 *   - `google/gemma-4-31b-it` — the paid server model; a ceiling, not a proxy.
 * The true E2B/E4B numbers require the browser harness at /dev/queryspec-eval.
 *
 * Usage:
 *   OPENROUTER_API_KEY=... node scripts/eval-queryspec.mjs [model ...]
 */

import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const webRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const TENANT = "11111111-1111-1111-1111-111111111111";

// `google/gemma-4-31b-it` is the paid, production server model — the `:free`
// variant is aggressively rate-limited upstream and is not what Crece runs.
const MODELS = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["google/gemma-4-26b-a4b-it:free", "google/gemma-4-31b-it"];

/** Reads the key from the environment, falling back to apps/api/.env. */
function apiKey() {
  if (process.env.OPENROUTER_API_KEY) return process.env.OPENROUTER_API_KEY;
  const envPath = join(webRoot, "..", "api", ".env");
  if (existsSync(envPath)) {
    const m = readFileSync(envPath, "utf8").match(/^OPENROUTER_API_KEY=(.*)$/m);
    if (m) return m[1].trim().replace(/^["']|["']$/g, "");
  }
  return null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Free tier allows ~20 req/min, and providers 429 in bursts — pace and retry. */
async function callModelWithRetry(model, key, system, user, attempts = 4) {
  for (let i = 0; i < attempts; i++) {
    try {
      return await callModel(model, key, system, user);
    } catch (e) {
      const is429 = /\b429\b/.test(String(e.message));
      if (!is429 || i === attempts - 1) throw e;
      await sleep(8000 * (i + 1));
    }
  }
  throw new Error("inalcanzable");
}

async function callModel(model, key, system, user) {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "X-Title": "Crece QuerySpec eval",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0,
      max_tokens: 512,
    }),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 160)}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

const outDir = mkdtempSync(join(webRoot, "node_modules", ".cache-eval-"));
try {
  execFileSync(
    join(webRoot, "node_modules", ".bin", "tsc"),
    [
      "src/lib/offline/schema.ts", "src/lib/offline/db.ts",
      "src/lib/offline/query-executor.ts", "src/lib/offline/queryspec-eval.ts",
      "--outDir", outDir, "--module", "commonjs", "--target", "es2022",
      "--moduleResolution", "node", "--skipLibCheck", "--esModuleInterop",
      "--strict", "false",
    ],
    { cwd: webRoot, stdio: "inherit" },
  );

  const require = createRequire(join(webRoot, "package.json"));
  require("fake-indexeddb/auto");
  const { executeOfflineQuery } = require(join(outDir, "query-executor.js"));
  // Corpus + grader shared with the browser harness — single source of truth.
  const { CORPUS, gradeParsedSpec, foldTally } = require(join(outDir, "queryspec-eval.js"));

  // The production prompt and parser, pulled from the real module. Read as text
  // (not required) because offline-chat.ts imports browser-only engine code we
  // must not load in Node. `schemaPrompt` and `parseSpec` are pure functions, so
  // extracting their source and evaluating it reproduces production EXACTLY —
  // no re-derivation that could drift from what ships.
  const src = readFileSync(join(webRoot, "src/lib/offline-chat.ts"), "utf8");
  const SPEC_SYSTEM = src.match(/export const SPEC_SYSTEM = `([\s\S]*?)`;/)[1];
  const { SYNCED_TABLES, ALLOWED_COLUMNS } = require(join(outDir, "schema.js"));

  // Reuse the production schemaPrompt() verbatim — it depends only on the
  // (imported) table/column allowlists, so we inject those as its scope.
  const schemaSrc = src
    .match(/export function schemaPrompt[\s\S]*?\n}/)[0]
    .replace("export function schemaPrompt(): string", "function schemaPrompt()");
  const schemaPrompt = new Function(
    "SYNCED_TABLES",
    "ALLOWED_COLUMNS",
    `${schemaSrc}; return schemaPrompt;`,
  )(SYNCED_TABLES, ALLOWED_COLUMNS);
  const system = `${SPEC_SYSTEM}\n\n${schemaPrompt()}`;

  // Reuse the production parser verbatim.
  const parseSrc = src.match(/export function parseSpec[\s\S]*?\n}/)[0]
    .replace("export function parseSpec(raw: string): QuerySpec | { error: string } | null", "function parseSpec(raw)")
    .replace(/: \w+/g, "");
  const parseSpec = new Function(`${parseSrc}; return parseSpec;`)();

  const key = apiKey();
  if (!key) {
    console.error("Falta OPENROUTER_API_KEY (en el entorno o en apps/api/.env)");
    process.exit(1);
  }

  console.log(`Corpus: ${CORPUS.length} preguntas · temperature=0\n`);
  const summary = [];

  for (const model of MODELS) {
    let tally = { parsed: 0, valid: 0, table: 0, semantic: 0 };
    let errors = 0;
    const failures = [];

    for (const item of CORPUS) {
      let raw;
      try {
        raw = await callModelWithRetry(model, key, system, item.q);
        await sleep(3500); // stay under the free-tier per-minute budget
      } catch (e) {
        errors++;
        failures.push(`${item.q} → ERROR ${e.message}`);
        continue;
      }

      const spec = parseSpec(raw);
      const g = await gradeParsedSpec(item, spec, (s) => executeOfflineQuery(s, TENANT), raw);
      tally = foldTally(tally, g);
      if (g.failure) failures.push(`${item.q} → ${g.failure}`);
    }

    const n = CORPUS.length;
    const pct = (x) => `${((x / n) * 100).toFixed(0)}%`;
    summary.push({ model, ...tally, errors });

    console.log(`── ${model}`);
    console.log(`   JSON parseable : ${tally.parsed}/${n}  ${pct(tally.parsed)}`);
    console.log(`   Spec válido    : ${tally.valid}/${n}  ${pct(tally.valid)}`);
    console.log(`   Tabla correcta : ${tally.table}/${n}  ${pct(tally.table)}`);
    console.log(`   Semántica ok   : ${tally.semantic}/${n}  ${pct(tally.semantic)}`);
    if (errors) console.log(`   Errores de API : ${errors}`);
    if (failures.length) {
      console.log(`   Fallos:`);
      failures.forEach((f) => console.log(`     · ${f}`));
    }
    console.log("");
  }

  console.log("Recordatorio: estos son PROXIES (4B activos / 31B). E2B y E4B");
  console.log("reales solo corren en navegador (/dev/queryspec-eval) y puntuarán igual o peor.");
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
