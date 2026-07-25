#!/usr/bin/env node
/**
 * Copies the MediaPipe GenAI WASM fileset from node_modules into `public/`.
 *
 * Self-hosting these files is what makes on-device E2B work offline: the
 * default `FilesetResolver` base path is the jsDelivr CDN, which is by
 * definition unreachable with no network.
 *
 * They are copied at build time rather than committed because the fileset is
 * ~79 MB, and because keeping it in sync with the installed package version is
 * the whole point — a stale committed copy would silently mismatch the JS glue.
 *
 * Runs from `prebuild`/`predev`. Missing package is a warning, not an error:
 * the app still works online against the CDN default.
 */

import { cp, mkdir, readdir, rm, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = dirname(fileURLToPath(import.meta.url));
const webRoot = join(__dirname, "..");
const destDir = join(webRoot, "public", "mediapipe-wasm");

function resolveWasmDir() {
  // Resolve the package entry rather than its package.json: the `exports` map
  // does not expose "./package.json" (ERR_PACKAGE_PATH_NOT_EXPORTED). Going
  // through the entry also resolves pnpm's store symlink to the real path.
  const require = createRequire(join(webRoot, "package.json"));
  try {
    const entry = require.resolve("@mediapipe/tasks-genai");
    return join(dirname(entry), "wasm");
  } catch {
    return null;
  }
}

const srcDir = resolveWasmDir();

if (!srcDir || !existsSync(srcDir)) {
  console.warn(
    "[mediapipe-wasm] @mediapipe/tasks-genai/wasm no encontrado — se omite la copia.\n" +
      "                 El motor on-device E2B usará el CDN (no funciona offline).",
  );
  process.exit(0);
}

// Replace wholesale so a package upgrade never leaves stale files behind.
await rm(destDir, { recursive: true, force: true });
await mkdir(destDir, { recursive: true });
await cp(srcDir, destDir, { recursive: true });

const files = await readdir(destDir);
let total = 0;
for (const f of files) {
  total += (await stat(join(destDir, f))).size;
}

console.log(
  `[mediapipe-wasm] ${files.length} archivos (${(total / 1024 ** 2).toFixed(0)} MB) → public/mediapipe-wasm`,
);
