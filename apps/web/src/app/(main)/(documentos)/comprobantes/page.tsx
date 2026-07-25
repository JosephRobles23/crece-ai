"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card } from "@crece/ui";
import { useAuth } from "@/lib/auth-context";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

interface Comprobante {
  id: string;
  origen: string;
  tipo_cp: string | null;
  serie: string | null;
  numero: string | null;
  fecha_emision: string | null;
  fecha_vcto: string | null;
  ruc_contraparte: string | null;
  razon_social_contraparte: string | null;
  total: number | null;
  moneda: string;
  estado_tesorito: string;
  periodo: string | null;
}

const ESTADO_STYLES: Record<string, { label: string; bg: string; text: string }> = {
  NO_VALIDADO:  { label: "No validado",  bg: "#E5E7EB", text: "#374151" },
  SUSTENTADO:   { label: "Sustentado",   bg: "#DBEAFE", text: "#1E40AF" },
  PENDIENTE:    { label: "Pendiente",    bg: "#FEF3C7", text: "#8A7B1E" },
  SUGERIDO:     { label: "Sugerido",     bg: "#E7FE7B", text: "#3F4633" },
  CONCILIADO:   { label: "Conciliado",   bg: "#DCFCE7", text: "#5E7A3E" },
  VENCIDO:      { label: "Vencido",      bg: "#FEE2E2", text: "#A35543" },
  ANOMALIA:     { label: "Anomalía",     bg: "#FECACA", text: "#991B1B" },
};

const TIPO_LABELS: Record<string, string> = { "01": "F", "03": "B", "07": "NC", "08": "ND" };

export default function ComprobantesPage() {
  const { profile, loading: authLoading } = useAuth();
  const TENANT_ID = profile?.tenantId ?? "";
  const [comprobantes, setComprobantes] = useState<Comprobante[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [filterEstado, setFilterEstado] = useState("");
  const [filterOrigen, setFilterOrigen] = useState("");
  const [filterPeriodo, setFilterPeriodo] = useState("202606");
  const [syncError, setSyncError] = useState<string | null>(null);

  const fetchComprobantes = useCallback(async () => {
    if (!TENANT_ID) return;
    setLoading(true);
    const params = new URLSearchParams({ limit: "50" });
    if (filterEstado) params.set("estado", filterEstado);
    if (filterOrigen) params.set("origen", filterOrigen);
    if (filterPeriodo) params.set("periodo", filterPeriodo);

    try {
      const res = await fetch(`${API_URL}/api/ingest/comprobantes?${params}`, {
        headers: { "X-Tenant-Id": TENANT_ID },
      });
      if (res.ok) setComprobantes(await res.json());
    } finally {
      setLoading(false);
    }
  }, [TENANT_ID, filterEstado, filterOrigen, filterPeriodo]);

  useEffect(() => { fetchComprobantes(); }, [fetchComprobantes]);

  const handleSync = async () => {
    if (!filterPeriodo) return;
    setSyncing(true);
    setSyncError(null);
    try {
      const res = await fetch(`${API_URL}/api/ingest/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Tenant-Id": TENANT_ID },
        body: JSON.stringify({ periodo: filterPeriodo }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setSyncError(body.detail ?? `Error ${res.status} al sincronizar con SIRE`);
      } else {
        await fetchComprobantes();
      }
    } catch {
      setSyncError("No se pudo conectar con el servidor");
    } finally {
      setSyncing(false);
    }
  };

  const fmt = (v: number | null, moneda = "PEN") =>
    v != null ? `${moneda === "USD" ? "$" : "S/"} ${v.toLocaleString("es-PE", { minimumFractionDigits: 2 })}` : "—";

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold text-[var(--olive)]">Comprobantes</h2>
        <Button variant="primary" size="default" onClick={handleSync} disabled={syncing || !filterPeriodo || !TENANT_ID}>
          {syncing ? "Sincronizando…" : "Sincronizar SIRE"}
        </Button>
      </div>

      {!authLoading && !TENANT_ID && (
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          No se pudo cargar el perfil del usuario. Recarga la página o vuelve a iniciar sesión.
        </div>
      )}

      {syncError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {syncError}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Período (ej: 202606)"
          value={filterPeriodo}
          onChange={(e) => setFilterPeriodo(e.target.value)}
          className="rounded-lg border border-[var(--muted)] bg-[var(--ivory)] px-3 py-2 text-sm text-[var(--olive)] focus:outline-none"
        />
        <select
          value={filterOrigen}
          onChange={(e) => setFilterOrigen(e.target.value)}
          className="rounded-lg border border-[var(--muted)] bg-[var(--ivory)] px-3 py-2 text-sm text-[var(--olive)] focus:outline-none"
        >
          <option value="">Todos (ventas + compras)</option>
          <option value="VENTA">Ventas (RVIE)</option>
          <option value="COMPRA">Compras (RCE)</option>
        </select>
        <select
          value={filterEstado}
          onChange={(e) => setFilterEstado(e.target.value)}
          className="rounded-lg border border-[var(--muted)] bg-[var(--ivory)] px-3 py-2 text-sm text-[var(--olive)] focus:outline-none"
        >
          <option value="">Todos los estados</option>
          {Object.entries(ESTADO_STYLES).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--muted)] bg-[var(--ivory)]">
              <tr>
                {["Tipo", "Serie-Número", "Fecha", "Vencimiento", "Contraparte", "Total", "Estado"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--olive-mid)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(authLoading || loading) ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-[var(--muted)]">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 animate-pulse rounded bg-gray-100" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : comprobantes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-[var(--olive-light)]">
                    No hay comprobantes. Usa "Sincronizar SIRE" para importarlos.
                  </td>
                </tr>
              ) : (
                comprobantes.map((cp) => {
                  const estado = ESTADO_STYLES[cp.estado_tesorito] ?? ESTADO_STYLES.NO_VALIDADO;
                  return (
                    <tr key={cp.id} className="border-b border-[var(--muted)] hover:bg-[var(--ivory)]">
                      <td className="px-4 py-3 font-mono font-semibold text-[var(--olive)]">
                        {TIPO_LABELS[cp.tipo_cp ?? ""] ?? cp.tipo_cp ?? "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-[var(--olive)]">
                        {cp.serie}-{cp.numero}
                      </td>
                      <td className="px-4 py-3 text-[var(--olive-mid)]">{cp.fecha_emision ?? "—"}</td>
                      <td className="px-4 py-3 text-[var(--olive-mid)]">{cp.fecha_vcto ?? "—"}</td>
                      <td className="px-4 py-3 max-w-[200px] truncate text-[var(--olive)]">
                        {cp.razon_social_contraparte ?? cp.ruc_contraparte ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[var(--olive)]">
                        {fmt(cp.total, cp.moneda)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
                          style={{ backgroundColor: estado.bg, color: estado.text }}
                        >
                          {estado.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {!authLoading && !loading && comprobantes.length > 0 && (
          <div className="border-t border-[var(--muted)] px-4 py-2 text-xs text-[var(--olive-light)]">
            {comprobantes.length} comprobante{comprobantes.length !== 1 ? "s" : ""}
          </div>
        )}
      </Card>
    </div>
  );
}
