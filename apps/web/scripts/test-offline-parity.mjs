#!/usr/bin/env node
/**
 * Parity + safety tests for the offline data plane.
 *
 * The offline executor must return the SAME numbers as the server's
 * `_group_and_aggregate` in `apps/api/app/core/query_builder.py`, or the
 * assistant would quote different figures depending on connectivity.
 *
 * When `python3` is available this extracts the real server function (via AST,
 * without importing the module and its `supabase` dependency) and compares
 * against it directly. Otherwise it falls back to EXPECTED, which was recorded
 * from that same function — so a drift in the Python side is still caught the
 * next time this runs somewhere with Python.
 *
 * Run: `pnpm test:offline`
 */

import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const webRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const apiRoot = join(webRoot, "..", "api");

const TENANT = "11111111-1111-1111-1111-111111111111";
const OTHER_TENANT = "22222222-2222-2222-2222-222222222222";

/** Nulls, zero, negatives and a missing key — the cases that break naive sums. */
const DATASET = [
  { ruc_contraparte: "20100", total: 100.5 },
  { ruc_contraparte: "20100", total: null },
  { ruc_contraparte: "20100", total: 250.25 },
  { ruc_contraparte: "20200", total: 0 },
  { ruc_contraparte: "20200", total: -40.75 },
  { ruc_contraparte: null, total: 33 },
  { ruc_contraparte: "20300" },
];

/** Recorded from the server's `_group_and_aggregate`. See header. */
const EXPECTED = {
  sum: { 20100: 350.75, 20200: -40.75, 20300: 0, null: 33 },
  count: { 20100: 3, 20200: 2, 20300: 1, null: 1 },
  avg: { 20100: 116.91666666666667, 20200: -20.375, 20300: 0, null: 33 },
  min: { 20100: 0, 20200: -40.75, 20300: 0, null: 33 },
  max: { 20100: 250.25, 20200: 0, 20300: 0, null: 33 },
};

const FNS = ["sum", "count", "avg", "min", "max"];

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "  ok  " : "  FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};

// --- Optionally derive the truth table from the real Python source ----------
function expectedFromPython() {
  const script = `
import json, ast
from collections import defaultdict
src = open('app/core/query_builder.py').read()
tree = ast.parse(src)
fn_src = [ast.get_source_segment(src, n) for n in tree.body
          if isinstance(n, ast.FunctionDef) and n.name == '_group_and_aggregate'][0]
ns = {'defaultdict': defaultdict}
exec(fn_src, ns)
f = ns['_group_and_aggregate']
rows = json.loads(${JSON.stringify(JSON.stringify(DATASET))})
out = {}
def key(v):
    # Match JS String(null) === 'null' so group keys compare across languages.
    return 'null' if v is None else str(v)
for fn in ['sum','count','avg','min','max']:
    out[fn] = {key(e['ruc_contraparte']): e[fn + '_total']
               for e in f(rows, ['ruc_contraparte'], {'column':'total','fn':fn})}
print(json.dumps(out))
`;
  try {
    const raw = execFileSync("python3", ["-c", script], {
      cwd: apiRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// --- Transpile the real modules and exercise them over fake-indexeddb -------
// Output must live inside the project tree, otherwise the transpiled `db.js`
// cannot resolve its `idb` import from apps/web/node_modules.
const outDir = mkdtempSync(join(webRoot, "node_modules", ".cache-offline-test-"));
try {
  execFileSync(
    join(webRoot, "node_modules", ".bin", "tsc"),
    [
      "src/lib/offline/schema.ts",
      "src/lib/offline/db.ts",
      "src/lib/offline/query-executor.ts",
      "--outDir", outDir,
      "--module", "commonjs",
      "--target", "es2022",
      "--moduleResolution", "node",
      "--skipLibCheck",
      "--esModuleInterop",
      "--strict", "false",
    ],
    { cwd: webRoot, stdio: "inherit" },
  );

  // Resolve deps from apps/web while loading the transpiled output.
  const require = createRequire(join(webRoot, "package.json"));
  require("fake-indexeddb/auto");
  const { replaceTable } = require(join(outDir, "db.js"));
  const { executeOfflineQuery, OfflineDataIncompleteError } = require(
    join(outDir, "query-executor.js"),
  );

  const fromPython = expectedFromPython();
  const truth = fromPython ?? EXPECTED;
  console.log(
    fromPython
      ? "Paridad contra app/core/query_builder.py (python3 disponible)\n"
      : "python3 no disponible — usando valores registrados del servidor\n",
  );

  const rows = DATASET.map((r, i) => ({ id: `id-${i}`, tenant_id: TENANT, ...r }));
  await replaceTable(TENANT, "comprobantes", rows, {
    syncedAt: new Date().toISOString(),
    truncated: false,
  });

  for (const fn of FNS) {
    const { rows: got } = await executeOfflineQuery(
      {
        table: "comprobantes",
        group_by: ["ruc_contraparte"],
        aggregate: { column: "total", fn },
        limit: 100,
      },
      TENANT,
    );
    const actual = Object.fromEntries(
      got.map((e) => [String(e.ruc_contraparte), e[`${fn}_total`]]),
    );
    const expected = truth[fn];
    const keys = new Set([...Object.keys(expected), ...Object.keys(actual)]);
    let ok = true;
    const bad = [];
    for (const k of keys) {
      const a = actual[k];
      const b = expected[k];
      const same =
        typeof a === "number" && typeof b === "number"
          ? Math.abs(a - b) < 1e-9
          : a === b;
      if (!same) {
        ok = false;
        bad.push(`${k}: servidor=${b} local=${a}`);
      }
    }
    check(`agregado ${fn} coincide con el servidor`, ok, bad.join(", "));
  }

  // --- Safety: refuse aggregates over a partial mirror ----------------------
  await replaceTable(
    TENANT,
    "bank_movements",
    [{ id: "b1", tenant_id: TENANT, banco: "BCP", monto: 10 }],
    { syncedAt: new Date().toISOString(), truncated: true },
  );

  let refused = false;
  try {
    await executeOfflineQuery(
      {
        table: "bank_movements",
        group_by: ["banco"],
        aggregate: { column: "monto", fn: "sum" },
      },
      TENANT,
    );
  } catch (e) {
    refused = e instanceof OfflineDataIncompleteError;
  }
  check("rechaza agregados sobre una copia parcial", refused);

  const listed = await executeOfflineQuery(
    { table: "bank_movements", limit: 10 },
    TENANT,
  );
  check(
    "permite listar sobre una copia parcial, marcándola",
    listed.rows.length === 1 && listed.meta.truncated === true,
  );

  // --- Safety: tenant isolation --------------------------------------------
  const other = await executeOfflineQuery(
    { table: "comprobantes", limit: 100 },
    OTHER_TENANT,
  );
  check("otro tenant no ve ninguna fila", other.rows.length === 0);

  // --- Allowlist ------------------------------------------------------------
  let blocked = false;
  try {
    await executeOfflineQuery({ table: "profiles", limit: 1 }, TENANT);
  } catch {
    blocked = true;
  }
  check("bloquea tablas fuera del allowlist", blocked);

  let badCol = false;
  try {
    await executeOfflineQuery(
      { table: "comprobantes", filters: [{ column: "tenant_id", op: "eq", value: "x" }] },
      TENANT,
    );
  } catch {
    badCol = true;
  }
  check("bloquea columnas fuera del allowlist", badCol);
} finally {
  rmSync(outDir, { recursive: true, force: true });
}

console.log("");
if (failures > 0) {
  console.error(`${failures} prueba(s) fallaron`);
  process.exit(1);
}
console.log("Todas las pruebas del plano offline pasaron.");
