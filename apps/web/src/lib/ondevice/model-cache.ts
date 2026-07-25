/**
 * Persistent cache for on-device model weights (Cache API).
 *
 * This is what makes offline inference actually possible: the first load
 * downloads the weights and stores them; later loads (including with no
 * network) stream straight from the cache.
 *
 * Only the LiteRT/MediaPipe engine needs this — Transformers.js manages its own
 * browser cache internally (`env.useBrowserCache`).
 */

import type { ProgressCallback } from "./types";

export const MODEL_CACHE_NAME = "krece-ondevice-models-v1";

function cachesAvailable(): boolean {
  return typeof caches !== "undefined";
}

/** True when the weights for `url` are already stored locally. */
export async function isModelCached(url: string): Promise<boolean> {
  if (!cachesAvailable()) return false;
  try {
    const cache = await caches.open(MODEL_CACHE_NAME);
    const hit = await cache.match(url);
    return !!hit;
  } catch {
    return false;
  }
}

/** Removes cached weights (e.g. to free space or force a re-download). */
export async function evictModel(url: string): Promise<boolean> {
  if (!cachesAvailable()) return false;
  try {
    const cache = await caches.open(MODEL_CACHE_NAME);
    return await cache.delete(url);
  } catch {
    return false;
  }
}

export interface StorageEstimate {
  usageBytes: number | null;
  quotaBytes: number | null;
}

/** Best-effort storage usage, for surfacing "no cabe el modelo" in the UI. */
export async function estimateStorage(): Promise<StorageEstimate> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.estimate) {
      return { usageBytes: null, quotaBytes: null };
    }
    const est = await navigator.storage.estimate();
    return {
      usageBytes: est.usage ?? null,
      quotaBytes: est.quota ?? null,
    };
  } catch {
    return { usageBytes: null, quotaBytes: null };
  }
}

function formatMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
}

/**
 * Returns a streaming reader over the model weights, downloading and caching
 * them on first use.
 *
 * Streams rather than buffering: a quantized E2B model is on the order of a
 * gigabyte, so materializing it as one `Uint8Array` risks OOM on mobile. On a
 * cache miss the response body is `tee()`d — one branch feeds the cache, the
 * other feeds the caller with byte-progress.
 *
 * A failed `cache.put` (e.g. quota exceeded) is non-fatal: the load continues,
 * it just will not be available offline next time.
 */
export async function openModelStream(
  url: string,
  onProgress?: ProgressCallback,
): Promise<ReadableStreamDefaultReader<Uint8Array>> {
  const cache = cachesAvailable() ? await caches.open(MODEL_CACHE_NAME) : null;

  // --- Fast path: already cached -------------------------------------------
  if (cache) {
    const hit = await cache.match(url);
    if (hit?.body) {
      onProgress?.({
        stage: "download",
        progress: 1,
        message: "Modelo local encontrado en cache",
      });
      return hit.body.getReader();
    }
  }

  // --- Slow path: download (and cache) -------------------------------------
  onProgress?.({
    stage: "download",
    progress: 0,
    message: "Descargando modelo…",
  });

  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(
      `No se pudo descargar el modelo (${response.status} ${response.statusText})`,
    );
  }

  const totalHeader = response.headers.get("content-length");
  const total = totalHeader ? Number(totalHeader) : 0;

  let consumerStream: ReadableStream<Uint8Array> = response.body;

  if (cache) {
    const [cacheBranch, consumerBranch] = response.body.tee();
    consumerStream = consumerBranch;
    // Fire-and-forget: caching must never block or break inference.
    void cache
      .put(url, new Response(cacheBranch, { headers: response.headers }))
      .catch((e) => {
        console.warn(
          "[ondevice] no se pudo cachear el modelo (seguirá funcionando online):",
          e,
        );
      });
  }

  // Wrap with a byte counter so the UI can show real download progress.
  let loaded = 0;
  const counted = consumerStream.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        loaded += chunk.byteLength;
        onProgress?.({
          stage: "download",
          progress: total > 0 ? Math.min(loaded / total, 1) : null,
          message:
            total > 0
              ? `Descargando modelo… ${formatMB(loaded)} / ${formatMB(total)}`
              : `Descargando modelo… ${formatMB(loaded)}`,
        });
        controller.enqueue(chunk);
      },
    }),
  );

  return counted.getReader();
}
