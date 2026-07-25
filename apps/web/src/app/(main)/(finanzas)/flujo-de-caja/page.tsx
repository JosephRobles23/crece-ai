"use client";

import { useEffect, useState, useMemo } from "react";
import { api } from "@/lib/api-client";
import { Card, AlertCard, Button } from "@krece/ui";
import { useAuth } from "@/lib/auth-context";
import { CashflowChart } from "@/components/cashflow-chart";

interface CashflowEntry {
  date: string;
  projected: number;
  actual: number;
  category: string;
}

interface CashflowAlert {
  alert_type: string;
  severity: string;
  message: string;
  date: string;
  deficit: number;
}

interface CashflowData {
  entries: CashflowEntry[];
  alerts: CashflowAlert[];
}

export default function FlujoDeCajaPage() {
  const { profile, loading: authLoading } = useAuth();
  const tenantId = profile?.tenantId ?? "";
  const [data, setData] = useState<CashflowData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"ALL" | "ACTUAL" | "PROJECTED">("ALL");

  useEffect(() => {
    if (!tenantId) return;
    async function fetchData() {
      setLoading(true);
      try {
        const res = await api.GET("/api/finance/cashflow", {
          headers: { "X-Tenant-Id": tenantId },
        });

        if (res.error) {
          throw new Error("Error al obtener el flujo de caja");
        }

        setData(res.data as CashflowData);
      } catch (err: any) {
        setError(err.message || "Error desconocido");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [tenantId]);

  // Filtered entries for the detailed table
  const filteredEntries = useMemo(() => {
    if (!data) return [];

    return data.entries.filter((e) => {
      if (filter === "ACTUAL") return e.actual > 0;
      if (filter === "PROJECTED") return e.projected > 0;
      return true;
    });
  }, [data, filter]);

  // Table pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [filter]);

  const totalPages = Math.ceil(filteredEntries.length / itemsPerPage);

  const paginatedEntries = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredEntries.slice(start, start + itemsPerPage);
  }, [filteredEntries, currentPage]);

  // Aggregate totals
  const aggregates = useMemo(() => {
    if (!data) return { actualInflow: 0, actualOutflow: 0, projInflow: 0, projOutflow: 0 };

    let actualInflow = 0;
    let actualOutflow = 0;
    let projInflow = 0;
    let projOutflow = 0;

    for (const e of data.entries) {
      if (e.category === "VENTAS") {
        actualInflow += e.actual;
        projInflow += e.projected;
      } else {
        actualOutflow += e.actual;
        projOutflow += e.projected;
      }
    }

    return { actualInflow, actualOutflow, projInflow, projOutflow };
  }, [data]);

  if (authLoading || loading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--olive)] border-t-transparent" />
        <p className="text-sm font-medium text-[var(--olive-mid)]">
          Cargando flujo de caja proyectado...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <AlertCard
          variant="danger"
          title="Error al cargar la información"
          description={error}
          icon="❌"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[var(--olive)]">
            Flujo de Caja Dinámico
          </h1>
          <p className="text-sm text-[var(--olive-light)]">
            Visualización integral de tus movimientos de tesorería históricos y previsiones.
          </p>
        </div>
      </div>

      {/* Dynamic Alerts */}
      {data?.alerts && data.alerts.length > 0 && (
        <div className="space-y-3">
          {data.alerts.map((alert, index) => (
            <AlertCard
              key={index}
              variant="danger"
              title={`Quiebre de Caja Estimado: ${new Date(alert.date + "T00:00:00").toLocaleDateString("es-PE", { day: "numeric", month: "long" })}`}
              description={alert.message}
              icon="⚠️"
              className="border-l-4 border-[var(--terracotta)] bg-[var(--terracotta-bg)] transition-all duration-300 hover:shadow-md animate-fade-in"
            />
          ))}
        </div>
      )}

      {/* Aggregated Totals Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4 bg-[var(--ivory)] border-none">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--olive-light)]">
            Cobros Históricos (Ventas)
          </p>
          <p className="mt-1 text-lg font-bold text-[var(--success)]">
            S/ {aggregates.actualInflow.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
          </p>
        </Card>
        <Card className="p-4 bg-[var(--ivory)] border-none">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--olive-light)]">
            Pagos Históricos (Egresos)
          </p>
          <p className="mt-1 text-lg font-bold text-[var(--terracotta)]">
            S/ {aggregates.actualOutflow.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
          </p>
        </Card>
        <Card className="p-4 bg-[var(--ivory)] border-none">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--olive-light)]">
            Cuentas por Cobrar Proyectadas
          </p>
          <p className="mt-1 text-lg font-bold text-[var(--success)]">
            S/ {aggregates.projInflow.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
          </p>
        </Card>
        <Card className="p-4 bg-[var(--ivory)] border-none">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--olive-light)]">
            Cuentas por Pagar Proyectadas
          </p>
          <p className="mt-1 text-lg font-bold text-[var(--terracotta)]">
            S/ {aggregates.projOutflow.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
          </p>
        </Card>
      </div>

      {/* Table Section */}
      <Card className="overflow-hidden">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--muted)] p-5 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-semibold text-[var(--olive)]">Desglose Detallado</h3>
            <p className="text-xs text-[var(--olive-light)]">
              Listado detallado de cobros y pagos agrupados por fecha
            </p>
          </div>
          {/* Filters */}
          <div className="flex gap-2">
            <Button
              variant={filter === "ALL" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setFilter("ALL")}
            >
              Todos
            </Button>
            <Button
              variant={filter === "ACTUAL" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setFilter("ACTUAL")}
            >
              Histórico (Real)
            </Button>
            <Button
              variant={filter === "PROJECTED" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setFilter("PROJECTED")}
            >
              Proyectado
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-[var(--olive-mid)]">
            <thead className="bg-[var(--ivory)] text-xs font-semibold uppercase text-[var(--olive-light)]">
              <tr>
                <th className="px-6 py-3">Fecha</th>
                <th className="px-6 py-3">Categoría</th>
                <th className="px-6 py-3">Tipo</th>
                <th className="px-6 py-3 text-right">Ingreso (S/)</th>
                <th className="px-6 py-3 text-right">Egreso (S/)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--muted)]">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-xs text-[var(--olive-light)]">
                    No se encontraron movimientos con el filtro seleccionado.
                  </td>
                </tr>
              ) : (
                paginatedEntries.map((e, index) => {
                  const isVenta = e.category === "VENTAS";
                  const type = e.actual > 0 ? "Real" : "Proyectado";
                  const isProjected = e.actual === 0;

                  return (
                    <tr key={index} className="transition-colors hover:bg-black/[0.01]">
                      <td className="whitespace-nowrap px-6 py-4 font-medium text-[var(--olive)]">
                        {new Date(e.date + "T00:00:00").toLocaleDateString("es-PE", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-6 py-4">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-[var(--olive-mid)]">
                          {e.category}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${isProjected
                              ? "bg-[var(--gold-bg)] text-[var(--gold)]"
                              : "bg-[var(--success-bg)] text-[var(--success)]"
                            }`}
                        >
                          {type}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-[var(--success)]">
                        {isVenta
                          ? `S/ ${(e.actual + e.projected).toLocaleString("es-PE", {
                            minimumFractionDigits: 2,
                          })}`
                          : "—"}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-[var(--terracotta)]">
                        {!isVenta
                          ? `S/ ${(e.actual + e.projected).toLocaleString("es-PE", {
                            minimumFractionDigits: 2,
                          })}`
                          : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[var(--muted)] px-6 py-4 bg-black/[0.005]">
            <div className="text-xs text-[var(--olive-light)]">
              Mostrando {Math.min(filteredEntries.length, (currentPage - 1) * itemsPerPage + 1)} a{" "}
              {Math.min(filteredEntries.length, currentPage * itemsPerPage)} de{" "}
              {filteredEntries.length} registros
            </div>
            <div className="flex gap-2 items-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
              >
                Anterior
              </Button>
              <span className="text-xs font-semibold text-[var(--olive)] px-2">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
              >
                Siguiente
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Trajectory Chart (moved to bottom) */}
      {data && <CashflowChart entries={data.entries} />}
    </div>
  );
}
