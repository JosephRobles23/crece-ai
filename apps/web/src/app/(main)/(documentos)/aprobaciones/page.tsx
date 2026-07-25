"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card } from "@krece/ui";
import { useAuth } from "@/lib/auth-context";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

interface Approval {
  id: string;
  comprobante_id: string;
  comprobante_numero: string;
  comprobante_tipo: string;
  contraparte: string;
  total: number;
  moneda: string;
  score: number;
  score_label: string;
  bank_movements_preview: string[];
  suggested_at: string;
  dias_pendiente: number;
}

export default function AprobacionesPage() {
  const { profile } = useAuth();
  const TENANT_ID = profile?.tenantId ?? "";
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [acting, setActing] = useState<Record<string, boolean>>({});
  const [bulkRunning, setBulkRunning] = useState(false);

  const fetchApprovals = useCallback(async () => {
    if (!TENANT_ID) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/approvals/pending`, {
        headers: { "X-Tenant-Id": TENANT_ID },
      });
      if (res.ok) {
        const data: Approval[] = await res.json();
        setApprovals(data);
        setSelected(new Set());
      }
    } finally {
      setLoading(false);
    }
  }, [TENANT_ID]);

  useEffect(() => { fetchApprovals(); }, [fetchApprovals]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setSelected((prev) =>
      prev.size === approvals.length ? new Set() : new Set(approvals.map((a) => a.id))
    );
  };

  const handleAction = async (id: string, action: "approve" | "reject") => {
    setActing((prev) => ({ ...prev, [id]: true }));
    try {
      await fetch(`${API_URL}/api/approvals/${id}/${action}`, {
        method: "POST",
        headers: { "X-Tenant-Id": TENANT_ID },
      });
      setApprovals((prev) => prev.filter((a) => a.id !== id));
      setSelected((prev) => { const n = new Set(prev); n.delete(id); return n; });
    } finally {
      setActing((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleBulkApprove = async () => {
    if (selected.size === 0) return;
    setBulkRunning(true);
    const ids = Array.from(selected);
    await Promise.all(ids.map((id) => handleAction(id, "approve")));
    setBulkRunning(false);
  };

  const fmt = (v: number, moneda = "PEN") =>
    `${moneda === "USD" ? "$" : "S/"} ${v.toLocaleString("es-PE", { minimumFractionDigits: 2 })}`;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-semibold text-[var(--olive)]">Aprobaciones</h2>
          {!loading && (
            <span className="rounded-full bg-[#E7FE7B] px-2.5 py-0.5 text-sm font-semibold text-[var(--olive)]">
              {approvals.length} pendiente{approvals.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>
        {selected.size > 0 && (
          <Button
            variant="primary"
            size="default"
            onClick={handleBulkApprove}
            disabled={bulkRunning}
          >
            {bulkRunning ? "Aprobando…" : `✓ Aprobar ${selected.size} seleccionados`}
          </Button>
        )}
      </div>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--muted)] bg-[var(--ivory)]">
              <tr>
                <th className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={approvals.length > 0 && selected.size === approvals.length}
                    onChange={toggleAll}
                    className="rounded"
                  />
                </th>
                {["Comprobante", "Contraparte", "Monto", "Días", "Score", "Acciones"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--olive-mid)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="border-b border-[var(--muted)]">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="px-4 py-4">
                        <div className="h-4 animate-pulse rounded bg-gray-100" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : approvals.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center">
                    <p className="text-lg">🎉</p>
                    <p className="text-[var(--olive-mid)]">No hay aprobaciones pendientes</p>
                  </td>
                </tr>
              ) : (
                approvals.map((a) => {
                  const isHigh = a.score >= 0.85;
                  const scoreBg = isHigh ? "#E7FE7B" : "#FEF3C7";
                  const scoreText = isHigh ? "#3F4633" : "#8A7B1E";
                  const diasUrgent = a.dias_pendiente > 7;

                  return (
                    <tr
                      key={a.id}
                      className={`border-b border-[var(--muted)] transition-colors ${
                        selected.has(a.id) ? "bg-[#E7FE7B]/10" : "hover:bg-[var(--ivory)]"
                      }`}
                    >
                      <td className="px-4 py-4">
                        <input
                          type="checkbox"
                          checked={selected.has(a.id)}
                          onChange={() => toggleSelect(a.id)}
                          className="rounded"
                        />
                      </td>

                      {/* Comprobante */}
                      <td className="px-4 py-4">
                        <p className="font-mono font-semibold text-[var(--olive)]">{a.comprobante_numero}</p>
                        <p className="text-xs text-[var(--olive-light)]">{a.comprobante_tipo}</p>
                      </td>

                      {/* Contraparte */}
                      <td className="max-w-[180px] px-4 py-4">
                        <p className="truncate text-[var(--olive)]">{a.contraparte}</p>
                        {a.bank_movements_preview[0] && (
                          <p className="truncate text-xs text-[var(--olive-light)]">
                            {a.bank_movements_preview[0]}
                          </p>
                        )}
                      </td>

                      {/* Monto */}
                      <td className="px-4 py-4 font-semibold text-[var(--olive)]">
                        {fmt(a.total, a.moneda)}
                      </td>

                      {/* Días pendiente */}
                      <td className="px-4 py-4">
                        <span
                          className="inline-flex rounded-full px-2 py-0.5 text-xs font-medium"
                          style={{
                            backgroundColor: diasUrgent ? "#FEE2E2" : "#F3F4F6",
                            color: diasUrgent ? "#A35543" : "#6B7280",
                          }}
                        >
                          {a.dias_pendiente}d
                        </span>
                      </td>

                      {/* Score */}
                      <td className="px-4 py-4">
                        <span
                          className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold"
                          style={{ backgroundColor: scoreBg, color: scoreText }}
                        >
                          {Math.round(a.score * 100)}% · {a.score_label}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-4">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAction(a.id, "approve")}
                            disabled={acting[a.id]}
                            className="rounded-lg bg-[#5E7A3E] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                          >
                            ✓ Aprobar
                          </button>
                          <button
                            onClick={() => handleAction(a.id, "reject")}
                            disabled={acting[a.id]}
                            className="rounded-lg border border-[#A35543] px-3 py-1.5 text-xs font-semibold text-[#A35543] hover:bg-red-50 disabled:opacity-50"
                          >
                            ✗ Rechazar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
