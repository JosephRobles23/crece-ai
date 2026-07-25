"use client";

/**
 * On-device model manager (Configuración → MODELOS DE IA).
 *
 * Downloading the weights ahead of time is what makes offline actually work:
 * the router can only answer locally if the model is already cached, and the
 * cache can only be filled while online. This card is that operational step.
 */

import { useCallback, useEffect, useState } from "react";
import { Card, Button } from "@crece/ui";
import {
  detectCapability,
  type DeviceCapability,
} from "@/lib/model-router";
import {
  e2bModelUrl,
  estimateStorage,
  evictModel,
  isModelCached,
  isTierConfigured,
  preloadEngine,
  type LoadProgress,
  type OnDeviceTier,
} from "@/lib/ondevice";

const TIER_LABELS: Record<OnDeviceTier, string> = {
  e2b: "Gemma 4 E2B (móvil)",
  e4b: "Gemma 4 E4B (desktop)",
};

function formatGB(bytes: number): string {
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

export function OnDeviceModelManager() {
  const [cap, setCap] = useState<DeviceCapability | null>(null);
  const [e2bCached, setE2bCached] = useState<boolean | null>(null);
  const [storage, setStorage] = useState<{
    usageBytes: number | null;
    quotaBytes: number | null;
  } | null>(null);

  const [busyTier, setBusyTier] = useState<OnDeviceTier | null>(null);
  const [progress, setProgress] = useState<LoadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshCacheState = useCallback(async () => {
    const url = e2bModelUrl();
    setE2bCached(url ? await isModelCached(url) : null);
    setStorage(await estimateStorage());
  }, []);

  useEffect(() => {
    let active = true;
    detectCapability().then((c) => active && setCap(c));
    void refreshCacheState();
    return () => {
      active = false;
    };
  }, [refreshCacheState]);

  const handlePreload = async (tier: OnDeviceTier) => {
    setBusyTier(tier);
    setError(null);
    setProgress(null);
    try {
      await preloadEngine(tier, setProgress);
      await refreshCacheState();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al cargar el modelo");
      setProgress(null);
    } finally {
      setBusyTier(null);
    }
  };

  const handleEvict = async () => {
    const url = e2bModelUrl();
    if (!url) return;
    await evictModel(url);
    await refreshCacheState();
  };

  const configuredTiers = (["e4b", "e2b"] as OnDeviceTier[]).filter(
    isTierConfigured,
  );

  return (
    <Card className="mt-4 space-y-4 p-6">
      <div>
        <h2 className="font-serif text-lg font-bold text-[var(--olive)]">
          Modelo local (offline)
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[var(--olive-light)]">
          Descarga el modelo a este dispositivo para poder consultar sin
          conexión. Solo afecta a este navegador, no al resto del equipo.
        </p>
      </div>

      {/* Device capability */}
      <div className="grid gap-2 rounded-lg bg-[var(--ivory)] p-3 text-xs text-[var(--olive-mid)] sm:grid-cols-2">
        <div>
          <span className="font-semibold">WebGPU: </span>
          {cap === null ? "detectando…" : cap.hasWebGPU ? "disponible" : "no disponible"}
        </div>
        <div>
          <span className="font-semibold">Dispositivo: </span>
          {cap === null ? "—" : cap.isMobile ? "móvil" : "desktop"}
        </div>
        <div>
          <span className="font-semibold">Nivel soportado: </span>
          {cap === null ? "—" : cap.tier ? cap.tier.toUpperCase() : "ninguno"}
        </div>
        <div>
          <span className="font-semibold">Almacenamiento: </span>
          {storage?.usageBytes != null && storage?.quotaBytes != null
            ? `${formatGB(storage.usageBytes)} / ${formatGB(storage.quotaBytes)}`
            : "—"}
        </div>
        {cap && !cap.tier && (
          <p className="sm:col-span-2 text-[var(--olive-light)]">{cap.reason}</p>
        )}
      </div>

      {/* Per-tier actions */}
      {configuredTiers.length === 0 ? (
        <p className="rounded-lg bg-[var(--muted)]/30 p-3 text-xs text-[var(--olive-mid)]">
          No hay pesos on-device configurados en este despliegue. El asistente
          seguirá funcionando con el modelo del servidor. Para habilitar el modo
          local, define <code>NEXT_PUBLIC_ONDEVICE_E2B_MODEL_URL</code> o{" "}
          <code>NEXT_PUBLIC_ONDEVICE_E4B_MODEL_ID</code>.
        </p>
      ) : (
        <div className="space-y-3">
          {configuredTiers.map((tier) => {
            const supported = cap?.supportedTiers.includes(tier) ?? false;
            const isBusy = busyTier === tier;
            return (
              <div
                key={tier}
                className="flex flex-col gap-2 rounded-lg border border-[var(--muted)] p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="text-sm font-semibold text-[var(--olive)]">
                    {TIER_LABELS[tier]}
                  </div>
                  <div className="text-xs text-[var(--olive-light)]">
                    {!supported
                      ? "Este dispositivo no puede ejecutar este nivel"
                      : tier === "e2b"
                        ? e2bCached
                          ? "Descargado — disponible sin conexión"
                          : "No descargado"
                        : "Cache gestionado por Transformers.js"}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  {tier === "e2b" && e2bCached && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!!busyTier}
                      onClick={handleEvict}
                    >
                      Borrar
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="primary"
                    disabled={!supported || !!busyTier}
                    onClick={() => handlePreload(tier)}
                  >
                    {isBusy ? "Descargando…" : "Descargar"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Progress */}
      {progress && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-[var(--olive-mid)]">
            <span>{progress.message}</span>
            {progress.progress != null && (
              <span>{Math.round(progress.progress * 100)}%</span>
            )}
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--muted)]">
            <div
              className="h-full rounded-full bg-[var(--olive)] transition-all"
              style={{
                width:
                  progress.progress != null
                    ? `${Math.round(progress.progress * 100)}%`
                    : "100%",
                opacity: progress.progress != null ? 1 : 0.4,
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-[var(--terracotta-bg)] p-2 text-xs text-[var(--terracotta)]">
          {error}
        </p>
      )}
    </Card>
  );
}
