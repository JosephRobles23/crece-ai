/**
 * E2B on-device engine — LiteRT-LM via `@mediapipe/tasks-genai`.
 *
 * Target: mobile. Text-only (the Web LLM Inference task does not do vision in
 * this configuration), which is exactly why OCR stays server-side.
 *
 * Weights are a single `.task` / `.litertlm` bundle fetched from
 * `NEXT_PUBLIC_ONDEVICE_E2B_MODEL_URL` and cached via the Cache API so later
 * loads work offline.
 */

import {
  formatGemmaPrompt,
  OnDeviceAbortError,
  OnDeviceUnavailableError,
  type GenerateOptions,
  type OnDeviceChatMessage,
  type OnDeviceEngine,
  type OnDeviceTier,
  type ProgressCallback,
} from "./types";
import { openModelStream } from "./model-cache";

// Types are imported for typing only; the runtime import is dynamic so that
// Next.js never tries to evaluate the WASM bundle during SSR.
import type { LlmInference } from "@mediapipe/tasks-genai";

/** Pinned to the installed package version so wasm and JS stay in lockstep. */
const MEDIAPIPE_VERSION = "0.10.29";

const DEFAULT_WASM_BASE =
  `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-genai@${MEDIAPIPE_VERSION}/wasm`;

export function e2bModelUrl(): string {
  return process.env.NEXT_PUBLIC_ONDEVICE_E2B_MODEL_URL ?? "";
}

export function mediapipeWasmBase(): string {
  return process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_BASE ?? DEFAULT_WASM_BASE;
}

export function isE2BConfigured(): boolean {
  return e2bModelUrl().length > 0;
}

export class LiteRtE2BEngine implements OnDeviceEngine {
  readonly tier: OnDeviceTier = "e2b";

  private llm: LlmInference | null = null;
  private loadPromise: Promise<void> | null = null;
  /** Serializes generation — LlmInference allows one decode at a time. */
  private busy: Promise<unknown> = Promise.resolve();

  get modelId(): string {
    return e2bModelUrl();
  }

  isReady(): boolean {
    return this.llm !== null;
  }

  async load(onProgress?: ProgressCallback): Promise<void> {
    if (this.llm) return;
    // Concurrent callers share a single in-flight load.
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = this.doLoad(onProgress).catch((err) => {
      // Allow a later retry after a failed load.
      this.loadPromise = null;
      throw err;
    });
    return this.loadPromise;
  }

  private async doLoad(onProgress?: ProgressCallback): Promise<void> {
    if (typeof window === "undefined") {
      throw new OnDeviceUnavailableError(
        "El motor on-device solo puede cargarse en el navegador",
      );
    }
    const url = e2bModelUrl();
    if (!url) {
      throw new OnDeviceUnavailableError(
        "Falta NEXT_PUBLIC_ONDEVICE_E2B_MODEL_URL: no hay pesos E2B configurados",
      );
    }

    onProgress?.({
      stage: "runtime",
      progress: null,
      message: "Cargando runtime LiteRT-LM…",
    });

    const { FilesetResolver, LlmInference: LlmInferenceCtor } = await import(
      "@mediapipe/tasks-genai"
    );
    const fileset = await FilesetResolver.forGenAiTasks(mediapipeWasmBase());

    // Streams from cache when present; downloads + caches otherwise.
    const modelReader = await openModelStream(url, onProgress);

    onProgress?.({
      stage: "init",
      progress: null,
      message: "Inicializando modelo E2B en la GPU…",
    });

    this.llm = await LlmInferenceCtor.createFromOptions(fileset, {
      baseOptions: { modelAssetBuffer: modelReader },
      maxTokens: 2048,
      topK: 40,
      temperature: 0.4,
    });

    onProgress?.({
      stage: "ready",
      progress: 1,
      message: "Modelo E2B listo (on-device)",
    });
  }

  async generate(
    messages: OnDeviceChatMessage[],
    options: GenerateOptions = {},
  ): Promise<string> {
    await this.load();
    const llm = this.llm;
    if (!llm) {
      throw new OnDeviceUnavailableError("El modelo E2B no está cargado");
    }

    // Queue behind any in-flight generation (single-decode constraint).
    const run = this.busy.then(() => this.runGeneration(llm, messages, options));
    // Keep the chain alive even if this run rejects.
    this.busy = run.catch(() => undefined);
    return run;
  }

  private async runGeneration(
    llm: LlmInference,
    messages: OnDeviceChatMessage[],
    options: GenerateOptions,
  ): Promise<string> {
    const { signal, onToken } = options;

    if (signal?.aborted) throw new OnDeviceAbortError();

    let aborted = false;
    const onAbort = () => {
      aborted = true;
      // Cancels decoding; prefill/init are not cancellable in this API.
      try {
        llm.cancelProcessing();
      } catch {
        /* engine may already be idle */
      }
    };
    signal?.addEventListener("abort", onAbort, { once: true });

    const prompt = formatGemmaPrompt(messages);

    try {
      const result = await llm.generateResponse(
        prompt,
        (partial: string, done: boolean) => {
          if (aborted) return;
          if (partial) onToken?.(partial, false);
          if (done) onToken?.("", true);
        },
      );
      if (aborted) throw new OnDeviceAbortError();
      return result;
    } finally {
      signal?.removeEventListener("abort", onAbort);
    }
  }

  async dispose(): Promise<void> {
    try {
      this.llm?.close();
    } catch {
      /* already closed */
    }
    this.llm = null;
    this.loadPromise = null;
  }
}
