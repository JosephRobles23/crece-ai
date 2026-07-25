/**
 * E4B on-device engine — ONNX + WebGPU via `@huggingface/transformers` (v4).
 *
 * Target: desktop, where there is enough VRAM for the larger tier. Text-only.
 *
 * Weights come from an ONNX repo id (`NEXT_PUBLIC_ONDEVICE_E4B_MODEL_ID`),
 * e.g. `onnx-community/gemma-4-E4B-it-ONNX`. Transformers.js caches them in the
 * browser Cache API itself (`env.useBrowserCache`), so later loads work offline.
 *
 * WHY `pipeline("text-generation")` AND NOT `Gemma4ForConditionalGeneration`
 * ------------------------------------------------------------------------
 * The model card documents `AutoProcessor` + `Gemma4ForConditionalGeneration`.
 * Do NOT "fix" this file to match it — that would download more than we need.
 *
 * The Gemma 4 ONNX repos are multimodal, shipping four sessions:
 * `embed_tokens`, `decoder_model_merged`, `vision_encoder`, `audio_encoder`.
 * Transformers.js decides which to fetch in `resolveTypeConfig`:
 *
 *     if (nativeArch !== modelName &&
 *         modelName.endsWith("ForCausalLM") &&
 *         nativeArch.endsWith("ForConditionalGeneration")) { textOnly = true }
 *
 * `pipeline("text-generation")` resolves the class to `Gemma4ForCausalLM` while
 * the checkpoint declares `Gemma4ForConditionalGeneration`, which trips that
 * branch and loads ONLY `embed_tokens` + `decoder_model_merged` — skipping the
 * vision and audio encoders. Loading the ConditionalGeneration class directly
 * makes `modelName === nativeArch`, so `textOnly` stays false and both encoders
 * are downloaded for nothing. Crece's on-device path is text-only by design
 * (OCR is server-side), so the CausalLM route is the correct one.
 *
 * `Gemma4ForCausalLM` is declared as an empty subclass of
 * `Gemma4ForConditionalGeneration`, so there is no capability loss.
 *
 * NOT YET VERIFIED against real weights in a browser — see ADR-0007.
 */

import {
  OnDeviceAbortError,
  OnDeviceUnavailableError,
  type GenerateOptions,
  type OnDeviceChatMessage,
  type OnDeviceEngine,
  type OnDeviceTier,
  type ProgressCallback,
} from "./types";

import type { TextGenerationPipeline } from "@huggingface/transformers";

export function e4bModelId(): string {
  return process.env.NEXT_PUBLIC_ONDEVICE_E4B_MODEL_ID ?? "";
}

/** Quantization for the ONNX weights. q4f16 is the usual WebGPU sweet spot. */
function e4bDtype(): string {
  return process.env.NEXT_PUBLIC_ONDEVICE_E4B_DTYPE ?? "q4f16";
}

export function isE4BConfigured(): boolean {
  return e4bModelId().length > 0;
}

/** Shape of the progress events Transformers.js emits while fetching files. */
interface HfProgressEvent {
  status: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
}

export class TransformersE4BEngine implements OnDeviceEngine {
  readonly tier: OnDeviceTier = "e4b";

  private generator: TextGenerationPipeline | null = null;
  private loadPromise: Promise<void> | null = null;
  /** Serializes generation — one WebGPU decode session at a time. */
  private busy: Promise<unknown> = Promise.resolve();

  get modelId(): string {
    return e4bModelId();
  }

  isReady(): boolean {
    return this.generator !== null;
  }

  async load(onProgress?: ProgressCallback): Promise<void> {
    if (this.generator) return;
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = this.doLoad(onProgress).catch((err) => {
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
    const modelId = e4bModelId();
    if (!modelId) {
      throw new OnDeviceUnavailableError(
        "Falta NEXT_PUBLIC_ONDEVICE_E4B_MODEL_ID: no hay pesos E4B configurados",
      );
    }

    onProgress?.({
      stage: "runtime",
      progress: null,
      message: "Cargando runtime ONNX/WebGPU…",
    });

    const { pipeline, env } = await import("@huggingface/transformers");

    // Cache weights in the browser so later loads work without network.
    env.useBrowserCache = true;
    env.allowLocalModels = false;

    onProgress?.({
      stage: "download",
      progress: 0,
      message: "Descargando modelo E4B…",
    });

    this.generator = (await pipeline("text-generation", modelId, {
      device: "webgpu",
      dtype: e4bDtype(),
      progress_callback: (raw: unknown) => {
        const ev = raw as HfProgressEvent;
        if (ev.status === "progress" && typeof ev.progress === "number") {
          onProgress?.({
            stage: "download",
            progress: Math.min(ev.progress / 100, 1),
            message: `Descargando ${ev.file ?? "modelo"}… ${ev.progress.toFixed(0)}%`,
          });
        } else if (ev.status === "ready" || ev.status === "done") {
          onProgress?.({
            stage: "init",
            progress: null,
            message: "Inicializando modelo E4B en la GPU…",
          });
        }
      },
      // The option bag is wider than the exported type in v4; the cast keeps
      // `dtype`/`device` (both valid at runtime) from tripping the checker.
    } as never)) as TextGenerationPipeline;

    onProgress?.({
      stage: "ready",
      progress: 1,
      message: "Modelo E4B listo (on-device)",
    });
  }

  async generate(
    messages: OnDeviceChatMessage[],
    options: GenerateOptions = {},
  ): Promise<string> {
    await this.load();
    const generator = this.generator;
    if (!generator) {
      throw new OnDeviceUnavailableError("El modelo E4B no está cargado");
    }

    const run = this.busy.then(() =>
      this.runGeneration(generator, messages, options),
    );
    this.busy = run.catch(() => undefined);
    return run;
  }

  private async runGeneration(
    generator: TextGenerationPipeline,
    messages: OnDeviceChatMessage[],
    options: GenerateOptions,
  ): Promise<string> {
    const {
      signal,
      onToken,
      maxTokens = 1024,
      temperature = 0.3,
      topK = 40,
    } = options;

    if (signal?.aborted) throw new OnDeviceAbortError();

    const { TextStreamer, InterruptableStoppingCriteria } = await import(
      "@huggingface/transformers"
    );

    const stopper = new InterruptableStoppingCriteria();
    let aborted = false;
    const onAbort = () => {
      aborted = true;
      stopper.interrupt();
    };
    signal?.addEventListener("abort", onAbort, { once: true });

    let streamed = "";
    const streamer = new TextStreamer(generator.tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: (text: string) => {
        if (aborted || !text) return;
        streamed += text;
        onToken?.(text, false);
      },
    });

    try {
      const output = await generator(messages, {
        max_new_tokens: maxTokens,
        temperature,
        top_k: topK,
        do_sample: temperature > 0,
        streamer,
        stopping_criteria: stopper,
        return_full_text: false,
      });

      if (aborted) throw new OnDeviceAbortError();
      onToken?.("", true);

      return extractAssistantText(output) ?? streamed;
    } finally {
      signal?.removeEventListener("abort", onAbort);
    }
  }

  async dispose(): Promise<void> {
    try {
      await this.generator?.dispose();
    } catch {
      /* already disposed */
    }
    this.generator = null;
    this.loadPromise = null;
  }
}

/**
 * Pulls the assistant reply out of the pipeline output.
 *
 * With chat input the result is `[{ generated_text: Message[] }]`, so the reply
 * is the last message's `content`; with string input it is a plain string.
 * Both shapes are handled defensively — a mismatch falls back to the streamed
 * text rather than throwing.
 */
function extractAssistantText(output: unknown): string | null {
  const first = Array.isArray(output) ? output[0] : output;
  if (!first || typeof first !== "object") return null;

  const generated = (first as { generated_text?: unknown }).generated_text;
  if (typeof generated === "string") return generated;

  if (Array.isArray(generated)) {
    const last = generated[generated.length - 1] as
      | { content?: unknown }
      | undefined;
    if (last && typeof last.content === "string") return last.content;
  }
  return null;
}
