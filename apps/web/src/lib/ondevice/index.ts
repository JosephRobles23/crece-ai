/**
 * On-device engine registry.
 *
 * Owns one lazily-created singleton per tier (loading weights is expensive, so
 * an engine is reused across requests) and exposes the small surface the model
 * router needs.
 */

import { LiteRtE2BEngine, isE2BConfigured } from "./litert-e2b";
import { TransformersE4BEngine, isE4BConfigured } from "./transformers-e4b";
import {
  OnDeviceUnavailableError,
  type GenerateOptions,
  type OnDeviceChatMessage,
  type OnDeviceEngine,
  type OnDeviceTier,
  type ProgressCallback,
} from "./types";

export * from "./types";
export {
  isModelCached,
  evictModel,
  estimateStorage,
  MODEL_CACHE_NAME,
} from "./model-cache";
export { isE2BConfigured, e2bModelUrl, mediapipeWasmBase } from "./litert-e2b";
export { isE4BConfigured, e4bModelId } from "./transformers-e4b";

const engines = new Map<OnDeviceTier, OnDeviceEngine>();

/** True when weights for this tier have been configured via env. */
export function isTierConfigured(tier: OnDeviceTier): boolean {
  return tier === "e2b" ? isE2BConfigured() : isE4BConfigured();
}

/** True when at least one tier could run on this build. */
export function isOnDeviceConfigured(): boolean {
  return isE2BConfigured() || isE4BConfigured();
}

/** Returns (creating if needed) the singleton engine for `tier`. */
export function getEngine(tier: OnDeviceTier): OnDeviceEngine {
  const existing = engines.get(tier);
  if (existing) return existing;

  if (!isTierConfigured(tier)) {
    throw new OnDeviceUnavailableError(
      `El tier ${tier.toUpperCase()} no tiene pesos configurados`,
    );
  }

  const engine: OnDeviceEngine =
    tier === "e2b" ? new LiteRtE2BEngine() : new TransformersE4BEngine();
  engines.set(tier, engine);
  return engine;
}

/**
 * Warms up a tier ahead of time (e.g. when the user opts into on-device, or
 * before going offline). Safe to call repeatedly.
 */
export async function preloadEngine(
  tier: OnDeviceTier,
  onProgress?: ProgressCallback,
): Promise<void> {
  await getEngine(tier).load(onProgress);
}

export function isEngineReady(tier: OnDeviceTier): boolean {
  return engines.get(tier)?.isReady() ?? false;
}

/** Runs a chat completion on-device. Loads the engine on first use. */
export async function generateOnDevice(
  tier: OnDeviceTier,
  messages: OnDeviceChatMessage[],
  options?: GenerateOptions,
): Promise<string> {
  return getEngine(tier).generate(messages, options);
}

/** Frees GPU/WASM resources for every loaded engine. */
export async function disposeEngines(): Promise<void> {
  await Promise.all([...engines.values()].map((e) => e.dispose()));
  engines.clear();
}
