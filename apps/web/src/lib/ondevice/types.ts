/**
 * Shared contracts for on-device (in-browser) Gemma 4 inference.
 *
 * Two engines implement `OnDeviceEngine`:
 *   - E2B → LiteRT-LM via `@mediapipe/tasks-genai` (mobile target)
 *   - E4B → ONNX/WebGPU via `@huggingface/transformers` (desktop target)
 *
 * The router in `../model-router.ts` decides *which* tier runs; this layer only
 * knows how to load and run it.
 */

/** On-device model tiers. E2B targets mobile, E4B targets desktop. */
export type OnDeviceTier = "e2b" | "e4b";

export interface OnDeviceChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export type LoadStage =
  | "idle"
  | "runtime" // fetching the wasm/ort runtime
  | "download" // fetching model weights
  | "init" // building the inference session
  | "ready"
  | "error";

export interface LoadProgress {
  stage: LoadStage;
  /** 0..1 when known, otherwise null (indeterminate). */
  progress: number | null;
  /** Human-readable, Spanish — safe to render directly in the UI. */
  message: string;
}

export type ProgressCallback = (p: LoadProgress) => void;

export interface GenerateOptions {
  maxTokens?: number;
  temperature?: number;
  topK?: number;
  /** Called for each streamed chunk. `done` is true on the final call. */
  onToken?: (chunk: string, done: boolean) => void;
  /** Cancels decoding. Note: prefill/initialization may not be cancellable. */
  signal?: AbortSignal;
}

export interface OnDeviceEngine {
  readonly tier: OnDeviceTier;
  /** Identifier of the weights this engine will load (URL or HF model id). */
  readonly modelId: string;
  /** True when weights are resident and the session is built. */
  isReady(): boolean;
  /** Idempotent + concurrency-safe: parallel calls share one load. */
  load(onProgress?: ProgressCallback): Promise<void>;
  /** Runs a chat completion. Loads on first use. */
  generate(
    messages: OnDeviceChatMessage[],
    options?: GenerateOptions,
  ): Promise<string>;
  /** Frees GPU/WASM resources. */
  dispose(): Promise<void>;
}

/** Thrown when on-device inference cannot run (not configured, no WebGPU, …). */
export class OnDeviceUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OnDeviceUnavailableError";
  }
}

/** Thrown when generation was cancelled through an AbortSignal. */
export class OnDeviceAbortError extends Error {
  constructor(message = "Generación cancelada") {
    super(message);
    this.name = "OnDeviceAbortError";
  }
}

/**
 * Formats a chat into Gemma's turn template.
 *
 * Gemma has no dedicated `system` role — the convention is to prepend the
 * system text to the first user turn. Used by the LiteRT engine, which takes a
 * raw string prompt. (Transformers.js applies the tokenizer's own chat
 * template, so it does not need this.)
 */
export function formatGemmaPrompt(messages: OnDeviceChatMessage[]): string {
  const systemText = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content.trim())
    .filter(Boolean)
    .join("\n\n");

  const turns = messages.filter((m) => m.role !== "system");
  let out = "";
  let systemInjected = false;

  for (const turn of turns) {
    const role = turn.role === "assistant" ? "model" : "user";
    let content = turn.content;
    if (!systemInjected && role === "user" && systemText) {
      content = `${systemText}\n\n${content}`;
      systemInjected = true;
    }
    out += `<start_of_turn>${role}\n${content}<end_of_turn>\n`;
  }

  // If the chat was system-only, still surface the system text as a user turn.
  if (!systemInjected && systemText && turns.length === 0) {
    out += `<start_of_turn>user\n${systemText}<end_of_turn>\n`;
  }

  // Open the model turn so the LLM continues from there.
  out += "<start_of_turn>model\n";
  return out;
}
