/// <reference lib="webworker" />
//
// Crece service worker (Serwist).
//
// Compiled to `public/sw.js` at build time. The `webworker` lib is referenced
// per-file rather than added to the app-wide tsconfig, which would clash with
// the DOM lib everywhere else.
//
// ORDER MATTERS. Runtime rules are evaluated first-match-wins, so the guards
// below are deliberately placed BEFORE `defaultCache`, whose catch-all rules
// ("others" for same-origin, "cross-origin" for everything else) would
// otherwise swallow requests that must never be cached here.

import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { CacheFirst, NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

// Inlined at build time by Next (NEXT_PUBLIC_*).
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";
const E2B_MODEL_URL = process.env.NEXT_PUBLIC_ONDEVICE_E2B_MODEL_URL ?? "";

function hostOf(value: string): string | null {
  try {
    return value ? new URL(value).host : null;
  } catch {
    return null;
  }
}

const SUPABASE_HOST = hostOf(SUPABASE_URL);
const API_HOST = hostOf(API_URL);
const E2B_MODEL_HREF = E2B_MODEL_URL || null;

/** Weight files, by extension. Multi-GB — must never enter an SW cache. */
const MODEL_EXTENSIONS = /\.(task|litertlm|onnx|onnx_data|bin|gguf)$/i;

/** Hosts that serve model weights. */
const MODEL_HOSTS = /(^|\.)(huggingface\.co|hf\.co)$/i;

function isModelAsset(url: URL): boolean {
  if (E2B_MODEL_HREF && url.href === E2B_MODEL_HREF) return true;
  if (MODEL_HOSTS.test(url.host)) return true;
  return MODEL_EXTENSIONS.test(url.pathname);
}

function isSupabase(url: URL): boolean {
  if (SUPABASE_HOST && url.host === SUPABASE_HOST) return true;
  return /(^|\.)supabase\.(co|in)$/i.test(url.host);
}

const crecePrecedingCache: RuntimeCaching[] = [
  {
    // Model weights. `lib/ondevice/model-cache.ts` owns their caching; letting
    // the SW cache them too would double multi-GB storage and blow the quota.
    matcher: ({ url }) => isModelAsset(url),
    handler: new NetworkOnly(),
  },
  {
    // Supabase (auth + PostgREST + realtime). Never cached: tokens and tenant
    // rows would sit in a cache shared by every profile on the device, which
    // could serve one tenant's data to the next. Offline reads are meant to go
    // through the app's own IndexedDB layer, not through the SW.
    matcher: ({ url }) => isSupabase(url),
    handler: new NetworkOnly(),
  },
  {
    // Crece backend (FastAPI) and Next route handlers — same reasoning.
    matcher: ({ url, sameOrigin }) =>
      (API_HOST !== null && url.host === API_HOST) ||
      (sameOrigin && url.pathname.startsWith("/api/")),
    handler: new NetworkOnly(),
  },
  {
    // WASM runtimes: MediaPipe's fileset (~79 MB, served from /mediapipe-wasm/)
    // and ONNX Runtime's (~24 MB, emitted by webpack under /_next/static/).
    // Both are far too big to precache — they are fetched on demand the first
    // time a user actually enables on-device inference, then kept forever so
    // the engine can boot with no network. Cache-first is safe because both
    // paths are content-versioned by the build.
    matcher: ({ url, sameOrigin }) =>
      sameOrigin &&
      (url.pathname.startsWith("/mediapipe-wasm/") ||
        url.pathname.endsWith(".wasm")),
    handler: new CacheFirst({ cacheName: "krece-wasm-runtimes" }),
  },
];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [...crecePrecedingCache, ...defaultCache],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

serwist.addEventListeners();
