"use client";

/**
 * Offline data manager (Configuración → MODELOS DE IA).
 *
 * Downloading the data mirror is the operational step that makes the offline
 * assistant useful: the service worker intentionally does not cache Supabase
 * responses, so without a sync there is nothing to answer from.
 */

import { useCallback, useEffect, useState } from "react";
import { Card, Button } from "@crece/ui";
import { useAuth } from "@/lib/auth-context";
import {
  getOfflineStatus,
  syncOfflineData,
  wipeTenantDB,
  type OfflineStatus,
  type SyncProgress,
  type SyncReport,
} from "@/lib/offline";

function formatWhen(iso: string | null): string {
  if (!iso) return "nunca";
  const d = new Date(iso);
  return d.toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function OfflineDataManager() {
  const { profile } = useAuth();
  const tenantId = profile?.tenantId ?? null;

  const [status, setStatus] = useState<OfflineStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const [report, setReport] = useState<SyncReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!tenantId) return;
    try {
      setStatus(await getOfflineStatus(tenantId));
    } catch (e) {
      console.error("[offline] no se pudo leer el estado", e);
    }
  }, [tenantId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleSync = async () => {
    if (!tenantId) return;
    setSyncing(true);
    setError(null);
    setReport(null);
    setProgress(null);
    try {
      const r = await syncOfflineData(tenantId, setProgress);
      setReport(r);
      await refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al sincronizar");
    } finally {
      setSyncing(false);
      setProgress(null);
    }
  };

  const handleWipe = async () => {
    if (!tenantId) return;
    await wipeTenantDB(tenantId);
    setReport(null);
    await refresh();
  };

  const failed = report?.results.filter((r) => r.error) ?? [];

  return (
    <Card className="mt-4 space-y-4 p-6">
      <div>
        <h2 className="font-serif text-lg font-bold text-[var(--olive)]">
          Datos para consultas sin conexión
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[var(--olive-light)]">
          Guarda una copia de solo lectura de tus comprobantes, movimientos y
          conciliaciones en este dispositivo, para que el asistente pueda
          responder consultas sin internet. No se guardan contraseñas y nada se
          modifica desde aquí.
        </p>
      </div>

      <div className="grid gap-2 rounded-lg bg-[var(--ivory)] p-3 text-xs text-[var(--olive-mid)] sm:grid-cols-2">
        <div>
          <span className="font-semibold">Última sincronización: </span>
          {formatWhen(status?.oldestSyncedAt ?? null)}
        </div>
        <div>
          <span className="font-semibold">Registros guardados: </span>
          {status ? status.totalRows.toLocaleString("es-PE") : "—"}
        </div>
      </div>

      {status?.tables.length ? (
        <div className="divide-y divide-[var(--muted)]/50 text-xs">
          {status.tables.map((t) => (
            <div key={t.table} className="flex justify-between py-1.5">
              <span className="text-[var(--olive-mid)]">{t.table}</span>
              <span className="text-[var(--olive-light)]">
                {t.rowCount.toLocaleString("es-PE")} filas
                {t.truncated && " · parcial"}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {status?.anyTruncated && (
        <p className="rounded-lg bg-[var(--gold-bg,#FBF6E0)] p-3 text-xs leading-relaxed text-[var(--gold,#8A7B1E)]">
          <strong>Copia parcial.</strong> Algunas tablas superan el límite local,
          así que solo se guardaron los registros más recientes. Sin conexión, el
          asistente responderá consultas y listados, pero <strong>no</strong>{" "}
          calculará totales ni sumas sobre esas tablas: saldrían por debajo de la
          cifra real. Para totales exactos, conéctate.
        </p>
      )}

      {progress && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-[var(--olive-mid)]">
            <span>
              Sincronizando {progress.label}… ({progress.step}/
              {progress.totalSteps})
            </span>
            <span>{progress.rows.toLocaleString("es-PE")} filas</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--muted)]">
            <div
              className="h-full rounded-full bg-[var(--olive)] transition-all"
              style={{
                width: `${Math.round((progress.step / progress.totalSteps) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {report && failed.length === 0 && (
        <p className="rounded-lg bg-[var(--success-bg)] p-2 text-xs text-[var(--success)]">
          Datos actualizados —{" "}
          {report.results
            .reduce((n, r) => n + r.rows, 0)
            .toLocaleString("es-PE")}{" "}
          registros guardados en este dispositivo.
        </p>
      )}

      {failed.length > 0 && (
        <div className="rounded-lg bg-[var(--terracotta-bg)] p-2 text-xs text-[var(--terracotta)]">
          <p className="font-semibold">Algunas tablas no se sincronizaron:</p>
          <ul className="mt-1 list-inside list-disc">
            {failed.map((f) => (
              <li key={f.table}>
                {f.label}: {f.error}
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-[var(--terracotta-bg)] p-2 text-xs text-[var(--terracotta)]">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        {status?.hasData && (
          <Button
            type="button"
            variant="secondary"
            disabled={syncing}
            onClick={handleWipe}
          >
            Borrar datos locales
          </Button>
        )}
        <Button
          type="button"
          variant="primary"
          disabled={syncing || !tenantId}
          onClick={handleSync}
          className="shadow-sm hover:shadow"
        >
          {syncing ? "Sincronizando…" : "Sincronizar ahora"}
        </Button>
      </div>
    </Card>
  );
}
