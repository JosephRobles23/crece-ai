/**
 * Model router — decides, per component and per request, whether to run
 * on-device (Gemma E2B/E4B via WebGPU) or on the server ("grande"), honoring
 * the tenant feature flags and the physical reality of the device.
 *
 * Precedence (grilling 2026-07-25, Q4 — "reality wins, the flag decides only
 * when there is a choice"):
 *   1. Server-only components / writes (Ingesta, OCR, confirm_match)
 *        → always server. Offline ⇒ unavailable/queued.
 *   2. Offline + read-only-capable component + capable device
 *        → on-device over the IndexedDB cache, with a "modo local" banner,
 *          even if the flag says "grande" (grande needs network).
 *   3. Online → the tenant flag decides. "auto" ⇒ the device-capability router
 *        picks E2B (mobile) / E4B (desktop) with a server fallback.
 *
 * The decision layer here is pure and testable; the actual inference engines
 * live in `./ondevice` (LiteRT-LM for E2B, Transformers.js for E4B) and are
 * loaded lazily so their WASM/ONNX runtimes never enter the SSR path.
 */

import { COMPONENT_CATALOG, type ComponentKey, type FeatureFlags } from "./feature-flags";
import {
  generateOnDevice,
  isTierConfigured,
  isOnDeviceConfigured,
  OnDeviceUnavailableError,
  type GenerateOptions,
  type OnDeviceChatMessage,
  type OnDeviceTier,
} from "./ondevice";

export type Placement = "ondevice" | "server";
export type { OnDeviceTier, OnDeviceChatMessage, GenerateOptions };
export { OnDeviceUnavailableError, isTierConfigured, isOnDeviceConfigured };

/** On-device model tiers (LiteRT-LM / Transformers.js in the browser). */
export const ONDEVICE_MODELS: Record<OnDeviceTier, string> = {
  e2b: "gemma-4-e2b",
  e4b: "gemma-4-e4b",
};

/** Placeholder identifier for server-served work (backend picks the real ID). */
export const GRANDE_LABEL = "google/gemma-4 (servidor)";

// --- Minimal WebGPU typings (avoids depending on @webgpu/types) --------------
interface MinimalAdapter {
  features: { has(name: string): boolean };
  limits: Record<string, number>;
}
interface MinimalGPU {
  requestAdapter(): Promise<MinimalAdapter | null>;
}

export interface DeviceCapability {
  hasWebGPU: boolean;
  isMobile: boolean;
  shaderF16: boolean;
  /** Hardware-viable tiers, best first. Ignores whether weights are configured. */
  supportedTiers: OnDeviceTier[];
  /** Best hardware-viable tier, or null if none. */
  tier: OnDeviceTier | null;
  reason: string;
}

export function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

export function isOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}

// Rough VRAM/storage-buffer fit heuristics. E4B needs more headroom than E2B.
const E2B_MIN_STORAGE = 512 * 1024 * 1024; // ~512 MB
const E4B_MIN_STORAGE = 1024 * 1024 * 1024; // ~1 GB

export async function detectCapability(): Promise<DeviceCapability> {
  const mobile = isMobileDevice();
  const base = {
    hasWebGPU: false,
    isMobile: mobile,
    shaderF16: false,
    supportedTiers: [] as OnDeviceTier[],
    tier: null as OnDeviceTier | null,
  };

  if (typeof navigator === "undefined" || !("gpu" in navigator)) {
    return { ...base, reason: "WebGPU no disponible" };
  }

  try {
    const gpu = (navigator as unknown as { gpu: MinimalGPU }).gpu;
    const adapter = await gpu.requestAdapter();
    if (!adapter) return { ...base, reason: "Sin adaptador WebGPU" };

    const shaderF16 = adapter.features.has("shader-f16");
    const maxBuf = Number(adapter.limits?.maxStorageBufferBindingSize ?? 0);

    // Mobile targets E2B only; desktop prefers E4B but can fall back to E2B.
    const supportedTiers: OnDeviceTier[] = [];
    if (!mobile && maxBuf >= E4B_MIN_STORAGE) supportedTiers.push("e4b");
    if (maxBuf >= E2B_MIN_STORAGE) supportedTiers.push("e2b");

    const tier = supportedTiers[0] ?? null;

    return {
      hasWebGPU: true,
      isMobile: mobile,
      shaderF16,
      supportedTiers,
      tier,
      reason: tier
        ? `WebGPU ok → ${tier.toUpperCase()}${shaderF16 ? " (f16)" : ""}`
        : "WebGPU sin memoria suficiente para un modelo on-device",
    };
  } catch (e) {
    return { ...base, reason: `Error detectando WebGPU: ${String(e)}` };
  }
}

export interface RouteDecision {
  component: ComponentKey;
  placement: Placement;
  tier: OnDeviceTier | null;
  model: string;
  online: boolean;
  /** True when we degraded to local specifically because the device is offline. */
  offlineLocal: boolean;
  /** True when the component cannot run at all right now (server-only + offline). */
  unavailable: boolean;
  /** User-facing note to render (e.g. offline banner), or null. */
  banner: string | null;
  reason: string;
}

const META_BY_KEY = Object.fromEntries(
  COMPONENT_CATALOG.map((c) => [c.key, c]),
) as Record<ComponentKey, (typeof COMPONENT_CATALOG)[number]>;

export interface ResolveOptions {
  /**
   * Whether weights for a tier are available. Injectable for tests; defaults to
   * the real env-backed check.
   */
  tierConfigured?: (tier: OnDeviceTier) => boolean;
}

/** Best tier that is both hardware-viable and has configured weights. */
function pickRunnableTier(
  cap: DeviceCapability,
  tierConfigured: (t: OnDeviceTier) => boolean,
): OnDeviceTier | null {
  return cap.supportedTiers.find(tierConfigured) ?? null;
}

/**
 * Pure decision function — no I/O. Given the flags, device capability and the
 * online state, returns where this component should run for this request.
 */
export function resolvePlacement(
  component: ComponentKey,
  flags: FeatureFlags,
  cap: DeviceCapability,
  online: boolean,
  options: ResolveOptions = {},
): RouteDecision {
  const tierConfigured = options.tierConfigured ?? isTierConfigured;
  const meta = META_BY_KEY[component];
  const base = {
    component,
    tier: null as OnDeviceTier | null,
    online,
    offlineLocal: false,
    unavailable: false,
    banner: null as string | null,
  };

  // (1) Server-only components and the OCR selector: always server.
  if (meta.kind === "server-only" || meta.kind === "ocr") {
    if (!online) {
      return {
        ...base,
        placement: "server",
        model: GRANDE_LABEL,
        unavailable: true,
        banner: "Sin conexión: esta acción requiere servidor y se encolará.",
        reason: "server-only + offline → encolar",
      };
    }
    return {
      ...base,
      placement: "server",
      model: GRANDE_LABEL,
      reason: "server-only → servidor",
    };
  }

  const runnableTier = pickRunnableTier(cap, tierConfigured);

  // (2) Offline: only on-device is possible, read-only over the cache.
  if (!online) {
    if (meta.onDeviceCapable && runnableTier) {
      return {
        ...base,
        placement: "ondevice",
        tier: runnableTier,
        model: ONDEVICE_MODELS[runnableTier],
        offlineLocal: true,
        banner: "Modo local sin conexión — respondiendo con datos en cache.",
        reason: "offline + capaz → on-device sobre cache",
      };
    }
    return {
      ...base,
      placement: "server",
      model: GRANDE_LABEL,
      unavailable: true,
      banner: "Sin conexión y sin modelo local disponible en este dispositivo.",
      reason: "offline + sin capacidad → no disponible",
    };
  }

  // (3) Online: the tenant flag decides.
  const flag = flags[component];
  if (flag === "grande") {
    return {
      ...base,
      placement: "server",
      model: GRANDE_LABEL,
      reason: "flag=grande → servidor",
    };
  }

  // flag === "auto": device capability decides, with a server fallback.
  if (runnableTier) {
    return {
      ...base,
      placement: "ondevice",
      tier: runnableTier,
      model: ONDEVICE_MODELS[runnableTier],
      reason: `flag=auto + capaz → on-device (${runnableTier.toUpperCase()})`,
    };
  }
  return {
    ...base,
    placement: "server",
    model: GRANDE_LABEL,
    reason: cap.tier
      ? "flag=auto pero sin pesos configurados → fallback grande"
      : "flag=auto pero sin capacidad → fallback grande",
  };
}

/** Convenience: detect capability + online state, then resolve placement. */
export async function decideForComponent(
  component: ComponentKey,
  flags: FeatureFlags,
): Promise<RouteDecision> {
  const cap = await detectCapability();
  return resolvePlacement(component, flags, cap, isOnline());
}

/**
 * Runs a chat completion on-device using the given tier.
 *
 * Loads the engine on first call (downloading and caching weights). Throws
 * `OnDeviceUnavailableError` when the tier has no configured weights or the
 * browser cannot run it — callers should treat that as "fall back to server".
 */
export async function runOnDevice(
  tier: OnDeviceTier,
  messages: OnDeviceChatMessage[],
  options?: GenerateOptions,
): Promise<string> {
  return generateOnDevice(tier, messages, options);
}

export interface RoutedRunResult {
  text: string;
  decision: RouteDecision;
  /** True when the on-device attempt failed and the server answered instead. */
  fellBackToServer: boolean;
  /** Populated when a fallback happened, for diagnostics. */
  fallbackReason?: string;
}

/**
 * Full round trip: decide placement, run it, and fall back to the server if the
 * on-device attempt fails for any reason (missing weights, GPU OOM, load error).
 *
 * This is the single place the fallback rule is implemented, so callers do not
 * each reimplement it. `runOnServer` is injected by the caller (it owns the
 * `/api/chat` transport).
 */
export async function routeAndRun(
  component: ComponentKey,
  flags: FeatureFlags,
  messages: OnDeviceChatMessage[],
  runOnServer: (messages: OnDeviceChatMessage[]) => Promise<string>,
  options?: GenerateOptions,
): Promise<RoutedRunResult> {
  const decision = await decideForComponent(component, flags);

  if (decision.unavailable) {
    throw new OnDeviceUnavailableError(
      decision.banner ?? "Acción no disponible sin conexión",
    );
  }

  if (decision.placement === "ondevice" && decision.tier) {
    try {
      const text = await runOnDevice(decision.tier, messages, options);
      return { text, decision, fellBackToServer: false };
    } catch (err) {
      // Offline: there is no server to fall back to — surface the failure.
      if (!decision.online) throw err;

      const fallbackReason =
        err instanceof Error ? err.message : "Error on-device desconocido";
      console.warn(
        `[model-router] on-device (${decision.tier}) falló, usando servidor:`,
        err,
      );
      const text = await runOnServer(messages);
      return {
        text,
        decision: {
          ...decision,
          placement: "server",
          tier: null,
          model: GRANDE_LABEL,
          reason: `${decision.reason} → fallback servidor`,
        },
        fellBackToServer: true,
        fallbackReason,
      };
    }
  }

  const text = await runOnServer(messages);
  return { text, decision, fellBackToServer: false };
}
