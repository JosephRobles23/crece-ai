"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useChat, type UseChatHelpers } from "@ai-sdk/react";
import { type UIMessage } from "ai";
import { useAuth } from "@/lib/auth-context";
import { OfflineAwareChatTransport } from "@/lib/offline-transport";
import { DEFAULT_FLAGS, readFeatureFlags, type FeatureFlags } from "@/lib/feature-flags";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import {
  Reasoning,
  ReasoningTrigger,
  ReasoningContent,
} from "@/components/ai-elements/reasoning";
import {
  Tool,
  ToolHeader,
  ToolContent,
} from "@/components/ai-elements/tool";
import { Suggestions, Suggestion } from "@/components/ai-elements/suggestion";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  KpiCard,
  BarChart,
  LineChart,
  DonutChart,
  RadarChart,
  DataTable,
  Dashboard,
  type VizData,
} from "@/components/chat/charts";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:9090";

const DOMAIN_LABELS: Record<string, string> = {
  ingest: "Ingesta SUNAT",
  reconcile: "Conciliación",
  finance: "Finanzas",
};

const TOOL_LABELS: Record<string, string> = {
  render_kpi_card: "Tarjeta KPI",
  render_bar_chart: "Gráfico de barras",
  render_line_chart: "Gráfico de líneas",
  render_donut_chart: "Gráfico de dona",
  render_radar_chart: "Gráfico de radar",
  render_data_table: "Tabla de datos",
  cashflow_query: "Consulta flujo de caja",
  cashflow_alert: "Alertas de flujo",
  aging_query: "Aging de cartera",
  sire_sync: "Sincronizar SIRE",
  bank_parse: "Parsear estado de cuenta",
  reconcile: "Ejecutar conciliación",
  match_detail: "Detalle de match",
  confirm_match: "Confirmar match",
};

const DEFAULT_SUGGESTIONS = [
  "¿Cómo va mi flujo de caja este mes?",
  "Ejecuta la conciliación de mis comprobantes",
  "¿Cuál es el aging de mis cuentas por cobrar?",
  "Sincroniza mis comprobantes de ventas de SUNAT",
];

function CreceLogo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="48" height="48" rx="16" fill="#1DA85A" />
      <rect x="9" y="11" width="30" height="6" rx="3" fill="white" />
      <rect x="21" y="17" width="6" height="20" rx="3" fill="white" />
      <path d="M37 8 L38.5 12 L42 13.5 L38.5 15 L37 19 L35.5 15 L32 13.5 L35.5 12 Z" fill="#FF5733" />
      <path d="M40 20 L40.8 22 L43 22.8 L40.8 23.6 L40 25.6 L39.2 23.6 L37 22.8 L39.2 22 Z" fill="#FF5733" opacity="0.6" />
    </svg>
  );
}

// ── Viz renderers (Chart.js) ──

const VIZ_RENDERERS: Record<string, React.ComponentType<{ data: VizData }>> = {
  kpi_card: KpiCard,
  bar_chart: BarChart,
  line_chart: LineChart,
  donut_chart: DonutChart,
  radar_chart: RadarChart,
  data_table: DataTable,
  dashboard: Dashboard,
};

function isVizOutput(toolName: string, output: unknown): output is VizData {
  return toolName.startsWith("render_") && typeof output === "object" && output !== null && "type" in output;
}

function isDomainTask(toolName: string): boolean {
  return Object.keys(DOMAIN_LABELS).includes(toolName);
}

// ── Typing indicator ──

function TypingIndicator() {
  return (
    <Message from="assistant">
      <div className="flex gap-2.5">
        <div className="shrink-0 mt-0.5">
          <CreceLogo size={28} />
        </div>
        <MessageContent className="text-[0.9rem] leading-relaxed text-[var(--foreground)]">
          <div className="flex items-center gap-1.5 py-2">
            <span className="size-2 rounded-full bg-[var(--muted-foreground)] animate-bounce [animation-delay:0ms]" />
            <span className="size-2 rounded-full bg-[var(--muted-foreground)] animate-bounce [animation-delay:150ms]" />
            <span className="size-2 rounded-full bg-[var(--muted-foreground)] animate-bounce [animation-delay:300ms]" />
          </div>
        </MessageContent>
      </div>
    </Message>
  );
}

// ── Message rendering ──

function ChatMessage({ message, isStreaming }: { message: UIMessage; isStreaming: boolean }) {
  if (message.role === "user") {
    return (
      <Message from="user">
        <MessageContent className="rounded-2xl rounded-br-md bg-[var(--primary)] px-4 py-2.5 text-[0.9rem] leading-relaxed text-[var(--primary-foreground)]">
          {message.parts.filter((p) => p.type === "text").map((p, i) => (
            <span key={i}>{p.text}</span>
          ))}
        </MessageContent>
      </Message>
    );
  }

  return (
    <Message from="assistant">
      <div className="flex gap-2.5">
        <div className="shrink-0 mt-0.5">
          <CreceLogo size={28} />
        </div>
        <MessageContent className="text-[0.9rem] leading-relaxed text-[var(--foreground)]">
          {message.parts.map((part, i) => {
            if (part.type === "text") {
              return (
                <MessageResponse key={i} isAnimating={isStreaming}>
                  {part.text}
                </MessageResponse>
              );
            }
            if (part.type === "reasoning") {
              return (
                <Reasoning key={i} isStreaming={isStreaming && i === message.parts.length - 1}>
                  <ReasoningTrigger
                    getThinkingMessage={(streaming) =>
                      streaming ? "Analizando..." : "Razonamiento"
                    }
                  />
                  <ReasoningContent>{part.text}</ReasoningContent>
                </Reasoning>
              );
            }
            if ("toolCallId" in part) {
              const toolName = "toolName" in part
                ? (part as { toolName: string }).toolName
                : part.type.startsWith("tool-") ? part.type.slice(5) : part.type;
              const state = (part as { state: string }).state;
              const output = "output" in part ? (part as { output: unknown }).output : undefined;

              if (isDomainTask(toolName)) {
                const label = DOMAIN_LABELS[toolName] ?? toolName;
                return (
                  <div key={i} className="my-1 flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-sm">
                    {state === "output-available" ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
                    ) : (
                      <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--muted-foreground)" strokeWidth="2"><path d="M21 12a9 9 0 1 1-6.219-8.56" /></svg>
                    )}
                    <span className="font-medium text-[var(--foreground)]">Agente de {label}</span>
                    <span className="text-xs text-[var(--muted-foreground)]">
                      {state === "output-available" ? "completado" : "ejecutando..."}
                    </span>
                  </div>
                );
              }

              if (isVizOutput(toolName, output)) {
                const Renderer = VIZ_RENDERERS[output.type];
                if (Renderer) {
                  return <Renderer key={i} data={output} />;
                }
              }

              const title = TOOL_LABELS[toolName] ?? toolName;
              return (
                <Tool key={i}>
                  <ToolHeader
                    title={title}
                    type="dynamic-tool"
                    toolName={toolName}
                    state={state === "output-available" ? "output-available" : "input-available"}
                  />
                  <ToolContent>
                    {state === "output-available" && output != null && (
                      <div className="text-xs text-[var(--muted-foreground)]">
                        {typeof output === "string" ? output : JSON.stringify(output as Record<string, unknown>, null, 2)}
                      </div>
                    )}
                  </ToolContent>
                </Tool>
              );
            }
            return null;
          })}
        </MessageContent>
      </div>
    </Message>
  );
}

// ── Conversation history drawer ──

interface ConversationMeta {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

function ConversationDrawer({
  open,
  onOpenChange,
  conversations,
  activeId,
  onSelect,
  onNew,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversations: ConversationMeta[];
  activeId: string;
  onSelect: (id: string) => void;
  onNew: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-80 sm:max-w-sm bg-[var(--background)] border-r border-[var(--border)] z-[60]">
        <SheetHeader>
          <SheetTitle>Conversaciones</SheetTitle>
          <SheetDescription>Tu historial de chat con Crece</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-1 px-4 pb-4 overflow-y-auto flex-1">
          <button
            type="button"
            onClick={() => { onNew(); onOpenChange(false); }}
            className="flex items-center gap-2 rounded-lg border border-dashed border-[var(--border)] px-3 py-2.5 text-sm text-[var(--muted-foreground)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--foreground)] mb-2"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            Nueva conversación
          </button>
          {conversations.map((conv) => (
            <button
              key={conv.id}
              type="button"
              onClick={() => { onSelect(conv.id); onOpenChange(false); }}
              className={`flex flex-col items-start gap-0.5 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                conv.id === activeId
                  ? "bg-[var(--accent)] text-[var(--foreground)]"
                  : "text-[var(--foreground)] hover:bg-[var(--accent)]/50"
              }`}
            >
              <span className="font-medium line-clamp-1">
                {conv.title || "Nueva conversación"}
              </span>
              <span className="text-xs text-[var(--muted-foreground)]">
                {new Date(conv.updated_at).toLocaleDateString("es-PE", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </button>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ── Main page ──

function generateId(): string {
  return crypto.randomUUID();
}

export default function AsistentePage() {
  const { session, profile, loading } = useAuth();
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("krece_active_conversation") || generateId();
    }
    return generateId();
  });
  const [conversations, setConversations] = useState<ConversationMeta[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [contextSuggestions, setContextSuggestions] = useState<string[]>(DEFAULT_SUGGESTIONS);
  const [initialLoading, setInitialLoading] = useState(true);

  const authHeaders = useMemo(() => ({
    ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    ...(profile?.tenantId ? { "X-Tenant-Id": profile.tenantId } : {}),
  }), [session?.access_token, profile?.tenantId]);

  // Live connectivity, so the composer can warn before the user types a whole
  // question that cannot be answered.
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  const tenantIdRef = useRef<string | null>(null);
  tenantIdRef.current = profile?.tenantId ?? null;

  const [flags, setFlags] = useState<FeatureFlags>(DEFAULT_FLAGS);
  useEffect(() => {
    const tid = profile?.tenantId;
    if (!tid) return;
    readFeatureFlags(tid).then(setFlags).catch(() => setFlags(DEFAULT_FLAGS));
  }, [profile?.tenantId]);
  const flagsRef = useRef<FeatureFlags>(DEFAULT_FLAGS);
  flagsRef.current = flags;

  // Offline-aware transport: identical to the previous HTTP transport while
  // online, and answers from the local mirror when the network is gone.
  const transport = useMemo(
    () =>
      new OfflineAwareChatTransport({
        api: `${API_URL}/api/chat`,
        headers: authHeaders,
        getTenantId: () => tenantIdRef.current,
        getFlags: () => flagsRef.current,
      }),
    [authHeaders],
  );

  const { messages, sendMessage, status, stop, setMessages } = useChat({
    id: conversationId,
    transport,
  });

  const isStreaming = status === "streaming" || status === "submitted";
  const showTypingIndicator = status === "submitted" && messages.length > 0 && messages[messages.length - 1]?.role === "user";

  // Extract suggestions from data-suggestions parts in last assistant message
  useEffect(() => {
    if (messages.length === 0) {
      setContextSuggestions(DEFAULT_SUGGESTIONS);
      return;
    }
    const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
    if (!lastAssistant) return;
    for (const part of lastAssistant.parts) {
      if (part.type === "data-suggestions" && "data" in part) {
        const data = (part as { data: unknown }).data;
        if (Array.isArray(data) && data.length > 0) {
          setContextSuggestions(data as string[]);
          return;
        }
      }
    }
  }, [messages]);

  // Persist active conversation id
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("krece_active_conversation", conversationId);
    }
  }, [conversationId]);

  // Load conversation history on mount
  useEffect(() => {
    if (!session?.access_token || !profile?.tenantId) return;

    const loadHistory = async () => {
      try {
        const res = await fetch(
          `${API_URL}/api/chat/conversations/${conversationId}/messages`,
          { headers: authHeaders },
        );
        if (res.ok) {
          const data = await res.json();
          if (data.messages?.length > 0) {
            setMessages(data.messages as UIMessage[]);
          }
        }
      } catch {
        // First conversation, no history yet
      } finally {
        setInitialLoading(false);
      }
    };

    loadHistory();
  }, [conversationId, session?.access_token, profile?.tenantId]);

  // Load conversations list
  const loadConversations = useCallback(async () => {
    if (!session?.access_token || !profile?.tenantId) return;
    try {
      const res = await fetch(`${API_URL}/api/chat/conversations`, {
        headers: authHeaders,
      });
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
      }
    } catch {
      // Ignore
    }
  }, [session?.access_token, profile?.tenantId, authHeaders]);

  const handleSelectConversation = useCallback(async (id: string) => {
    setConversationId(id);
    setMessages([]);
    setContextSuggestions(DEFAULT_SUGGESTIONS);
    setInitialLoading(true);
    try {
      const res = await fetch(
        `${API_URL}/api/chat/conversations/${id}/messages`,
        { headers: authHeaders },
      );
      if (res.ok) {
        const data = await res.json();
        if (data.messages?.length > 0) {
          setMessages(data.messages as UIMessage[]);
        }
      }
    } catch {
      // Ignore
    } finally {
      setInitialLoading(false);
    }
  }, [authHeaders, setMessages]);

  const handleNewConversation = useCallback(() => {
    const newId = generateId();
    setConversationId(newId);
    setMessages([]);
    setContextSuggestions(DEFAULT_SUGGESTIONS);
    setInitialLoading(false);
  }, [setMessages]);

  const handleSuggestionClick = (text: string) => {
    sendMessage({ text });
    setInput("");
  };

  const handleSubmit = ({ text }: { text: string }) => {
    if (!text.trim()) return;
    sendMessage({ text });
    setInput("");
  };

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-8rem)] items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-[var(--muted-foreground)]">
          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 12a9 9 0 1 1-6.219-8.56" />
          </svg>
          <span>Cargando asistente</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col">
      {/* Header compacto — siempre visible */}
      <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-[var(--border)]">
        <button
          type="button"
          onClick={() => { loadConversations(); setDrawerOpen(true); }}
          className="rounded-lg p-1.5 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--foreground)]"
          title="Historial de conversaciones"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        </button>
        <CreceLogo size={24} />
        {!online && (
          <span
            title="Sin conexión: respondo con los datos guardados en este dispositivo. No puedo sincronizar SUNAT, leer comprobantes con OCR ni confirmar conciliaciones."
            className="shrink-0 cursor-help rounded-full bg-[var(--muted)]/50 px-2 py-0.5 text-[10px] font-semibold text-[var(--olive-mid)]"
          >
            modo local
          </span>
        )}
        <div className="flex-1">
          <p className="text-xs text-[var(--muted-foreground)]">
            {!online
              ? "Sin conexión — respondo consultas de solo lectura con los datos guardados en este dispositivo."
              : "Tu asistente financiero. Preguntame sobre flujo de caja, conciliación bancaria o facturación SUNAT."}
          </p>
        </div>
        <button
          type="button"
          onClick={handleNewConversation}
          className="rounded-lg p-1.5 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--foreground)]"
          title="Nueva conversación"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
      </div>

      <div className="flex-1 flex flex-col min-h-0">
        <Conversation className="flex-1">
          <ConversationContent className="gap-4 p-4">
            {messages.length === 0 && !initialLoading ? (
              <div className="flex h-full flex-col items-center justify-center px-6">
                <div className="flex flex-col items-center gap-5 text-center">
                  <CreceLogo size={56} />
                  <div>
                    <h2 className="text-xl font-semibold text-[var(--foreground)]">Hola, soy Crece</h2>
                    <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[var(--muted-foreground)]">
                      Tu asistente financiero. Preguntame sobre flujo de caja, conciliación bancaria o facturación SUNAT.
                    </p>
                  </div>
                </div>
                <div className="mt-8 grid w-full max-w-lg grid-cols-2 gap-2.5">
                  {DEFAULT_SUGGESTIONS.map((text) => (
                    <button
                      key={text}
                      type="button"
                      onClick={() => handleSuggestionClick(text)}
                      className="group flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2.5 text-left text-xs leading-relaxed text-[var(--foreground)] transition-all hover:border-[var(--muted-foreground)] hover:shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                    >
                      {text}
                    </button>
                  ))}
                </div>
              </div>
            ) : initialLoading ? (
              <div className="flex h-full items-center justify-center">
                <div className="flex items-center gap-3 text-sm text-[var(--muted-foreground)]">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                  </svg>
                  <span>Cargando conversación</span>
                </div>
              </div>
            ) : (
              <>
                {messages.map((message, index) => (
                  <ChatMessage
                    key={message.id}
                    message={message}
                    isStreaming={isStreaming && index === messages.length - 1}
                  />
                ))}
                {showTypingIndicator && <TypingIndicator />}
              </>
            )}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>

        <div className="px-4 py-3">
          {/* Contextual suggestions */}
          {messages.length > 0 && !isStreaming && (
            <div className="mb-2">
              <Suggestions>
                {contextSuggestions.map((s) => (
                  <Suggestion
                    key={s}
                    suggestion={s}
                    onClick={handleSuggestionClick}
                    className="text-xs"
                  />
                ))}
              </Suggestions>
            </div>
          )}

          <PromptInput onSubmit={handleSubmit}>
            <PromptInputTextarea
              placeholder={isStreaming ? "Crece está respondiendo..." : "Pregunta sobre tus finanzas..."}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="min-h-[44px] max-h-[120px] text-[0.9rem] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]/60"
            />
            <PromptInputFooter>
              <div />
              <PromptInputSubmit
                status={status}
                onStop={stop}
                disabled={!input.trim() && !isStreaming}
                className="rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary)]/80 disabled:opacity-25"
              />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </div>

      <ConversationDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        conversations={conversations}
        activeId={conversationId}
        onSelect={handleSelectConversation}
        onNew={handleNewConversation}
      />
    </div>
  );
}
