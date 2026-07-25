/**
 * Per-tenant AI model feature flags (frontend).
 *
 * These flags decide, per component, whether work prefers on-device inference
 * (Gemma E2B/E4B in the browser) or the server "grande" models. This module
 * holds the shared schema + Supabase read/write. The placement decision itself
 * lives in `model-router.ts`.
 *
 * Design decisions (grilling 2026-07-25):
 *   Q1 per-tenant product setting in Supabase `tenant_settings`.
 *   Q2 per-component, options constrained to what is physically possible.
 *   Q3 placement flags are binary {auto | grande}; the device picks E2B/E4B.
 *   Q5 OCR is a server-model selector {gemma | openai}.
 *   Q6 default posture is "grande" everywhere; on-device is opt-in.
 *   Q7 editable by admin and gerente.
 */

import { getSupabase } from "./supabase";

export type PlacementFlag = "auto" | "grande";
export type OcrFlag = "gemma" | "openai";
export type FlagValue = PlacementFlag | OcrFlag;

export type ComponentKey =
  | "supervisor"
  | "conciliacion"
  | "cashflow"
  | "ingesta"
  | "ocr";

export type FeatureFlags = Record<ComponentKey, FlagValue>;

export type ComponentKind = "placement" | "server-only" | "ocr";

export interface ComponentMeta {
  key: ComponentKey;
  label: string;
  description: string;
  kind: ComponentKind;
  /** Can this component ever run in the browser (on-device)? */
  onDeviceCapable: boolean;
  /** Tooltip explaining why on-device is locked (server-only / ocr). */
  note?: string;
}

/** UI catalog — order is the display order in Configuración. */
export const COMPONENT_CATALOG: ComponentMeta[] = [
  {
    key: "supervisor",
    label: "Router / Supervisor",
    description: "Clasifica la intención del mensaje y enruta a los subagentes.",
    kind: "placement",
    onDeviceCapable: true,
  },
  {
    key: "cashflow",
    label: "Análisis de Flujo de Caja",
    description: "Consultas y proyecciones de solo lectura (mejor candidato offline).",
    kind: "placement",
    onDeviceCapable: true,
  },
  {
    key: "conciliacion",
    label: "Conciliación (razonamiento)",
    description:
      "Sugerencias de emparejamiento sobre datos en cache. La confirmación (CONCILIADO) siempre corre en servidor con aprobación humana.",
    kind: "placement",
    onDeviceCapable: true,
  },
  {
    key: "ingesta",
    label: "Ingesta (SIRE / bancos)",
    description: "Sincronización con SUNAT y parseo de estados de cuenta.",
    kind: "server-only",
    onDeviceCapable: false,
    note: "Requiere red (SIRE/bancos): no puede correr en el dispositivo.",
  },
  {
    key: "ocr",
    label: "OCR de comprobantes",
    description: "Extracción de datos desde fotos de comprobantes (visión).",
    kind: "ocr",
    onDeviceCapable: false,
    note: "La visión es solo de servidor: los modelos on-device (E2B/E4B) son solo de texto.",
  },
];

/** Default posture (Q6): grande everywhere; OCR defaults to gemma (Q5). */
export const DEFAULT_FLAGS: FeatureFlags = {
  supervisor: "grande",
  conciliacion: "grande",
  cashflow: "grande",
  ingesta: "grande",
  ocr: "gemma",
};

/** Roles allowed to edit the flags (Q7). Compared case-insensitively. */
export const EDITOR_ROLES = ["admin", "gerente"];

export function canEditFlags(role: string | null | undefined): boolean {
  return !!role && EDITOR_ROLES.includes(role.toLowerCase());
}

/** Read a tenant's flags, merged over defaults. Never throws. */
export async function readFeatureFlags(tenantId: string): Promise<FeatureFlags> {
  try {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("tenant_settings")
      .select("feature_flags")
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (error) {
      console.error("[readFeatureFlags]", error);
      return { ...DEFAULT_FLAGS };
    }
    const stored = (data?.feature_flags ?? {}) as Partial<FeatureFlags>;
    return { ...DEFAULT_FLAGS, ...stored };
  } catch (e) {
    console.error("[readFeatureFlags]", e);
    return { ...DEFAULT_FLAGS };
  }
}

/**
 * Upsert a tenant's flags. RLS enforces that only admin/gerente of the tenant
 * can write, so a non-editor caller will get a permission error here.
 */
export async function writeFeatureFlags(
  tenantId: string,
  flags: FeatureFlags,
  userId: string,
): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from("tenant_settings").upsert(
    {
      tenant_id: tenantId,
      feature_flags: flags,
      updated_at: new Date().toISOString(),
      updated_by: userId,
    },
    { onConflict: "tenant_id" },
  );
  if (error) throw error;
}
