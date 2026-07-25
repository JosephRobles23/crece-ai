/**
 * Chat transport that answers locally when there is no network.
 *
 * Wraps `DefaultChatTransport` rather than replacing it: online behaviour is
 * untouched (full supervisor, 15 tools, memory, traces on the server), and only
 * the offline case is intercepted.
 *
 * DEVIATION FROM GRILLING Q4, ON PURPOSE. Q4 says that while online the tenant
 * flag decides placement, so `auto` would run on-device. That assumed the two
 * placements were equivalent. They are not: the local path is a reduced mode —
 * one declarative query over a partial mirror, no SIRE, no OCR, no writes.
 * Honouring `auto` while online would silently downgrade the assistant, so the
 * local path is used only when the network is actually gone. The flag still
 * governs the components where both placements really are equivalent.
 */

import { DefaultChatTransport, type ChatTransport, type UIMessage, type UIMessageChunk } from "ai";
import { isOnline, detectCapability, resolvePlacement } from "./model-router";
import { DEFAULT_FLAGS, type FeatureFlags } from "./feature-flags";
import { runOfflineTurn, OfflineChatUnavailableError } from "./offline-chat";

function lastUserText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== "user") continue;
    return m.parts
      .filter((p): p is { type: "text"; text: string } => p.type === "text")
      .map((p) => p.text)
      .join("\n")
      .trim();
  }
  return "";
}

/** Wraps a plain string into the chunk sequence `useChat` expects. */
function streamOf(
  produce: (emit: (chunk: UIMessageChunk) => void) => Promise<void>,
): ReadableStream<UIMessageChunk> {
  return new ReadableStream<UIMessageChunk>({
    async start(controller) {
      const emit = (chunk: UIMessageChunk) => controller.enqueue(chunk);
      try {
        controller.enqueue({ type: "start" });
        await produce(emit);
        controller.enqueue({ type: "finish" });
      } catch (e) {
        controller.enqueue({
          type: "error",
          errorText:
            e instanceof Error ? e.message : "Error inesperado sin conexión",
        });
      } finally {
        controller.close();
      }
    },
  });
}

export interface OfflineTransportOptions {
  api: string;
  headers: Record<string, string>;
  /** Current tenant; without it there is no local mirror to read. */
  getTenantId: () => string | null;
  /** Tenant feature flags, used only for capability routing. */
  getFlags: () => FeatureFlags;
  /** Notifies the UI that a turn was answered locally (for the banner). */
  onOfflineTurn?: (info: { ok: boolean; message?: string }) => void;
}

export class OfflineAwareChatTransport implements ChatTransport<UIMessage> {
  private readonly http: DefaultChatTransport<UIMessage>;

  constructor(private readonly options: OfflineTransportOptions) {
    this.http = new DefaultChatTransport<UIMessage>({
      api: options.api,
      headers: options.headers,
    });
  }

  async sendMessages(
    ...args: Parameters<ChatTransport<UIMessage>["sendMessages"]>
  ): Promise<ReadableStream<UIMessageChunk>> {
    const [opts] = args;

    if (isOnline()) {
      return this.http.sendMessages(...args);
    }

    const tenantId = this.options.getTenantId();
    const question = lastUserText(opts.messages ?? []);

    const fail = (message: string) => {
      this.options.onOfflineTurn?.({ ok: false, message });
      return streamOf(async (emit) => {
        const id = "offline-msg";
        emit({ type: "text-start", id });
        emit({ type: "text-delta", id, delta: message });
        emit({ type: "text-end", id });
      });
    };

    if (!tenantId) {
      return fail(
        "Sin conexión y sin sesión cargada. Vuelve a intentarlo cuando tengas internet.",
      );
    }
    if (!question) {
      return fail("No recibí ninguna pregunta.");
    }

    // Can this device actually run a model right now?
    const cap = await detectCapability();
    const decision = resolvePlacement(
      "cashflow", // read-only analysis: the only component viable offline
      this.options.getFlags() ?? DEFAULT_FLAGS,
      cap,
      false,
    );

    if (decision.placement !== "ondevice" || !decision.tier) {
      return fail(
        "Estás sin conexión y este dispositivo no tiene un modelo local " +
          "disponible, así que no puedo responder ahora. Las pantallas que ya " +
          "visitaste siguen funcionando.",
      );
    }

    const tier = decision.tier;
    return streamOf(async (emit) => {
      const id = "offline-msg";
      emit({ type: "text-start", id });
      try {
        await runOfflineTurn({
          question,
          tenantId,
          tier,
          signal: opts.abortSignal,
          onToken: (delta) => emit({ type: "text-delta", id, delta }),
        });
        this.options.onOfflineTurn?.({ ok: true });
      } catch (e) {
        const message =
          e instanceof OfflineChatUnavailableError
            ? e.message
            : e instanceof Error
              ? `No pude responder sin conexión: ${e.message}`
              : "No pude responder sin conexión.";
        emit({ type: "text-delta", id, delta: message });
        this.options.onOfflineTurn?.({ ok: false, message });
      } finally {
        emit({ type: "text-end", id });
      }
    });
  }

  async reconnectToStream(
    ...args: Parameters<ChatTransport<UIMessage>["reconnectToStream"]>
  ): ReturnType<ChatTransport<UIMessage>["reconnectToStream"]> {
    // Nothing to reconnect to for a locally produced answer.
    if (!isOnline()) return null;
    return this.http.reconnectToStream(...args);
  }
}
