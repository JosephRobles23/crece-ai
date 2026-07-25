"use client";

import { useState, useEffect, useRef } from "react";
import { api } from "@/lib/api-client";
import { Card, Button, AlertCard } from "@krece/ui";
import { useAuth } from "@/lib/auth-context";

type ReportType = "cashflow" | "aging";
type JobStatus = "IDLE" | "PENDING" | "COMPLETED" | "FAILED";

export default function ReportesPage() {
  const { profile } = useAuth();
  const tenantId = profile?.tenantId ?? "";
  const [selectedReport, setSelectedReport] = useState<ReportType>("cashflow");
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<JobStatus>("IDLE");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // Clean up polling timer on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, []);

  const handleGenerateExcel = async () => {
    setError(null);
    setDownloadUrl(null);
    setJobId(null);
    setStatus("PENDING");

    try {
      const res = await api.POST("/api/reports/export", {
        headers: { "X-Tenant-Id": tenantId },
        body: {
          report_type: selectedReport,
          format: "xlsx",
          filters: {},
        },
      });

      if (res.error) {
        throw new Error("No se pudo iniciar el proceso de exportación.");
      }

      const data = res.data;
      setJobId(data.job_id);

      // Start polling
      startPolling(data.job_id);
    } catch (err: any) {
      setError(err.message || "Error al solicitar la generación del reporte.");
      setStatus("FAILED");
    }
  };

  const startPolling = (id: string) => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
    }

    pollingRef.current = setInterval(async () => {
      try {
        const res = await api.GET("/api/reports/{job_id}", {
          headers: { "X-Tenant-Id": tenantId },
          params: {
            path: { job_id: id },
          },
        });

        if (res.error) {
          throw new Error("Error al consultar el estado de la tarea.");
        }

        const data = res.data;
        if (data.status === "COMPLETED") {
          setStatus("COMPLETED");
          setDownloadUrl(data.download_url);
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
          }
        } else if (data.status === "FAILED") {
          setStatus("FAILED");
          setError("La compilación del reporte en Excel falló en el servidor.");
          if (pollingRef.current) {
            clearInterval(pollingRef.current);
          }
        }
      } catch (err: any) {
        setError(err.message || "Error de conexión durante el polling.");
        setStatus("FAILED");
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
        }
      }
    }, 2000); // Poll every 2 seconds
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-serif text-3xl font-bold text-[var(--olive)]">
          Centro de Reportes Financieros
        </h1>
        <p className="text-sm text-[var(--olive-light)]">
          Genera y descarga reportes contables oficiales en formato profesional Excel.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Selector Pane */}
        <Card className="p-5 space-y-4 md:col-span-1">
          <h2 className="font-semibold text-[var(--olive)] text-sm uppercase tracking-wider">
            Seleccionar Reporte
          </h2>
          <div className="flex flex-col gap-2">
            <button
              onClick={() => {
                setSelectedReport("cashflow");
                setStatus("IDLE");
                setError(null);
                setDownloadUrl(null);
              }}
              className={`flex flex-col items-start rounded-xl p-4 text-left transition-all ${selectedReport === "cashflow"
                  ? "bg-[var(--olive)] text-[var(--ivory)]"
                  : "bg-[var(--ivory)] text-[var(--olive)] hover:bg-black/[0.02]"
                }`}
            >
              <span className="font-bold text-sm">🗂️ Flujo de Caja</span>
              <span className="mt-1 text-[11px] opacity-85 leading-relaxed">
                Consolidado histórico real de bancos y previsiones de vencimientos.
              </span>
            </button>

            <button
              onClick={() => {
                setSelectedReport("aging");
                setStatus("IDLE");
                setError(null);
                setDownloadUrl(null);
              }}
              className={`flex flex-col items-start rounded-xl p-4 text-left transition-all ${selectedReport === "aging"
                  ? "bg-[var(--olive)] text-[var(--ivory)]"
                  : "bg-[var(--ivory)] text-[var(--olive)] hover:bg-black/[0.02]"
                }`}
            >
              <span className="font-bold text-sm">📊 Morosidad (Aging)</span>
              <span className="mt-1 text-[11px] opacity-85 leading-relaxed">
                Antigüedad de deudas pendientes de cobro por tramos de vencimiento.
              </span>
            </button>
          </div>
        </Card>

        {/* Action / Previsualizer Pane */}
        <Card className="p-6 md:col-span-2 space-y-6 flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="font-serif text-xl font-bold text-[var(--olive)]">
              {selectedReport === "cashflow"
                ? "Reporte de Flujo de Caja Proyectado vs. Real"
                : "Reporte de Antigüedad de Cartera de Clientes (Aging)"}
            </h2>

            <p className="text-sm text-[var(--olive-mid)] leading-relaxed">
              {selectedReport === "cashflow"
                ? "Este reporte exportará todas las transacciones monetarias registradas en la base de datos de movimientos bancarios y los comprobantes de compra/venta pendientes de pago. Es ideal para análisis de solvencia futura, auditoría contable y planificación presupuestaria mensual de la gerencia."
                : "Este reporte consolida el estatus de las facturas por cobrar emitidas a tus clientes. Organiza las facturas vigentes en cuatro buckets relativos a la fecha de emisión del reporte (0-30, 31-60, 61-90, 90+ días vencidos). Ideal para la gestión de cobranzas y alertas preventivas de morosidad."}
            </p>

            <div className="rounded-xl border border-[var(--muted)] bg-[var(--ivory)] p-4 text-xs text-[var(--olive-mid)] space-y-2">
              <p className="font-semibold text-[var(--olive)]">Especificaciones técnicas de exportación:</p>
              <ul className="list-disc pl-4 space-y-1">
                <li>Formato de archivo: Libro de Excel nativo (.xlsx)</li>
                <li>Estilo Galo corporativo (cabeceras destacadas, fuente Arial, columnas auto-ajustadas)</li>
                <li>Formato de celdas numéricas configurado con moneda peruana (S/ #,##0.00)</li>
                <li>Autolimpieza temporal activa (el enlace local expira tras 10 minutos)</li>
              </ul>
            </div>

            {/* Status alerts */}
            {status === "PENDING" && (
              <div className="flex items-center gap-3 rounded-[12px] bg-slate-50 p-4 border border-slate-200 animate-pulse">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--olive)] border-t-transparent" />
                <div className="text-xs text-[var(--olive-mid)]">
                  <p className="font-semibold text-[var(--olive)]">Generando reporte...</p>
                  <p className="opacity-90">Esto tomará sólo un instante. Consultando estado en segundo plano...</p>
                </div>
              </div>
            )}

            {status === "COMPLETED" && downloadUrl && (
              <AlertCard
                variant="info"
                title="¡Reporte compilado con éxito!"
                description="El archivo de Excel se encuentra listo para descargar. El enlace de descarga temporal expira en 10 minutos."
                icon="✅"
                className="bg-emerald-50 border-l-4 border-emerald-500 text-emerald-800"
              />
            )}

            {status === "FAILED" && error && (
              <AlertCard
                variant="danger"
                title="Error en la Generación"
                description={error}
                icon="❌"
                className="bg-red-50 border-l-4 border-red-500 text-red-800 animate-fade-in"
              />
            )}
          </div>

          <div className="pt-4 border-t border-[var(--muted)] flex items-center justify-end gap-3">
            {status === "COMPLETED" && downloadUrl ? (
              <a
                href={downloadUrl.startsWith("http") ? downloadUrl : `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}${downloadUrl}`}
                download
                className="inline-flex h-9 items-center justify-center rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white transition-all hover:bg-emerald-700 shadow-sm hover:shadow active:scale-95"
              >
                📥 Descargar Excel
              </a>
            ) : (
              <Button
                variant="primary"
                onClick={handleGenerateExcel}
                disabled={status === "PENDING"}
                className="shadow-sm hover:shadow"
              >
                {status === "PENDING" ? "Procesando..." : "⚡ Generar Excel"}
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
