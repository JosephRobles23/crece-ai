"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Card } from "@crece/ui";
import { useAuth } from "@/lib/auth-context";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

interface OcrResult {
  ruc_emisor: string | null;
  razon_social_emisor: string | null;
  tipo_comprobante: string | null;
  serie: string | null;
  numero: string | null;
  fecha_emision: string | null;
  fecha_vcto: string | null;
  moneda: string;
  subtotal: number | null;
  igv: number | null;
  total: number | null;
  descripcion_items: string | null;
  cuenta_sugerida: string | null;
  cuenta_nombre: string | null;
  razon_clasificacion: string | null;
  confianza_ocr: number | null;
}

interface CaptureDocument {
  id: string;
  filename: string;
  mime_type: string;
  status: string;
  ocr_result: OcrResult | null;
  cuenta_sugerida: string | null;
  cuenta_aprobada: string | null;
  razon_clasificacion: string | null;
  confianza_ocr: number | null;
  comprobante_id: string | null;
  error_message: string | null;
  thumbnail_url: string | null;
  created_at: string;
  updated_at: string;
}

const STATUS_STEPS = [
  { key: "UPLOADED", label: "Subida" },
  { key: "PROCESSING", label: "Lectura" },
  { key: "OCR_DONE", label: "Clasificación" },
  { key: "APPROVED", label: "Aprobado" },
];

const STATUS_ORDER: Record<string, number> = {
  UPLOADED: 0,
  PROCESSING: 1,
  OCR_DONE: 2,
  APPROVED: 3,
  FAILED: -1,
  REJECTED: -1,
};

function StepIndicator({ doc }: { doc: CaptureDocument }) {
  const current = STATUS_ORDER[doc.status] ?? -1;
  const failed = doc.status === "FAILED";

  return (
    <div className="flex items-center gap-0">
      {STATUS_STEPS.map((step, i) => {
        const completed = current > i;
        const active = current === i;
        const dotBg = completed
          ? "var(--olive)"
          : active
            ? "var(--lime)"
            : "#E4E8DD";
        const dotBorder = completed || active ? "var(--olive)" : "#CDD6C9";
        const innerDot = completed ? "#fff" : active ? "var(--olive)" : "#CDD6C9";
        const labelColor = completed || active ? "var(--olive)" : "var(--olive-light)";
        const labelWeight = active ? 600 : 400;

        return (
          <div key={step.key} className="flex flex-1 items-center">
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <span
                className="flex h-[18px] w-[18px] items-center justify-center rounded-full"
                style={{ background: dotBg, border: `2px solid ${dotBorder}` }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ background: innerDot }}
                />
              </span>
              <span
                className="whitespace-nowrap"
                style={{ fontSize: "9.5px", color: labelColor, fontWeight: labelWeight }}
              >
                {failed && i === 1 ? "Error" : step.label}
              </span>
            </div>
            {i < STATUS_STEPS.length - 1 && (
              <span
                className="mx-0.5 mb-4 h-0.5 flex-1"
                style={{ background: completed ? "var(--olive)" : "#E4E8DD" }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function OcrResultPanel({
  doc,
  onApprove,
  onReject,
  approving,
}: {
  doc: CaptureDocument;
  onApprove: (id: string, cuenta?: string) => void;
  onReject: (id: string) => void;
  approving: boolean;
}) {
  const ocr = doc.ocr_result;
  if (!ocr) return null;

  const fmt = (v: number | null) =>
    v != null
      ? `S/ ${v.toLocaleString("es-PE", { minimumFractionDigits: 2 })}`
      : "—";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-[var(--olive)]">
          Resultado · por aprobar
        </h2>
        <span className="rounded-full border border-[#DCE8BE] bg-[#F2F8E2] px-3 py-1 text-[11.5px] font-semibold text-[#5E7A3E]">
          OCR completado
        </span>
      </div>

      <div className="flex gap-4">
        {doc.thumbnail_url && (
          <div className="w-[120px] shrink-0">
            <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-[10px] border border-[#E4DFD6] bg-[#F7F5EF]">
              {doc.mime_type.startsWith("image/") ? (
                <img
                  src={doc.thumbnail_url}
                  alt={doc.filename}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-center font-mono text-[10px] leading-snug text-[var(--olive-light)]">
                  PDF
                  <br />
                  {doc.filename}
                </span>
              )}
            </div>
          </div>
        )}
        <div className="flex-1">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--olive-light)]">
            Datos extraídos (OCR)
          </div>
          {[
            ["Proveedor", ocr.razon_social_emisor],
            ["RUC", ocr.ruc_emisor],
            ["Comprobante", `${ocr.serie ?? ""}-${ocr.numero ?? ""}`],
          ].map(([label, val]) => (
            <div
              key={label}
              className="flex justify-between py-1 text-[12.5px]"
            >
              <span className="text-[var(--olive-light)]">{label}</span>
              <span className="font-medium text-[var(--olive)]">{val ?? "—"}</span>
            </div>
          ))}
          <div className="border-t border-[#F4F1EC]" />
          {[
            ["Subtotal", fmt(ocr.subtotal)],
            ["IGV (18%)", fmt(ocr.igv)],
          ].map(([label, val]) => (
            <div
              key={label}
              className="flex justify-between py-1 text-[12.5px]"
            >
              <span className="text-[var(--olive-light)]">{label}</span>
              <span className="text-[#637051]">{val}</span>
            </div>
          ))}
          <div className="border-t border-[#F4F1EC]" />
          <div className="flex justify-between py-1 text-[13.5px]">
            <span className="font-semibold text-[var(--olive)]">Total</span>
            <span className="font-bold text-[var(--olive)]">
              {fmt(ocr.total)}
            </span>
          </div>
          {ocr.fecha_vcto && (
            <div className="flex justify-between py-1 text-[12.5px]">
              <span className="text-[var(--olive-light)]">Vencimiento</span>
              <span className="font-medium text-[var(--olive)]">{ocr.fecha_vcto}</span>
            </div>
          )}
        </div>
      </div>

      {doc.razon_clasificacion && (
        <div className="rounded-[14px] border border-[#DCE8BE] bg-[#F2F8E2] p-4">
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-[7px] bg-[var(--lime)]">
              <span className="text-[15px] font-bold leading-none text-[var(--olive)]" style={{ fontFamily: "'Caveat', cursive" }}>T</span>
            </div>
            <span className="text-[13px] font-semibold text-[var(--olive)]">
              Clasificación contable automática
            </span>
          </div>
          <p className="text-[13px] leading-relaxed text-[var(--olive)]">
            {doc.razon_clasificacion}
          </p>
          <div className="mt-3 flex gap-2">
            <Button
              variant="primary"
              size="default"
              onClick={() => onApprove(doc.id)}
              disabled={approving}
              className="gap-1.5"
              style={{ borderRadius: 999, fontSize: "12.5px", padding: "9px 18px" }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              Aceptar cuenta {doc.cuenta_sugerida}
            </Button>
            <button
              onClick={() => onReject(doc.id)}
              disabled={approving}
              className="rounded-full border-[1.5px] border-[#D7E0D8] bg-white px-4 py-2 text-[12.5px] font-semibold text-[#637051] hover:bg-[var(--ivory)] disabled:opacity-50"
            >
              Descartar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CapturaPage() {
  const { profile, session } = useAuth();
  const authHeaders = (): Record<string, string> => {
    if (session?.access_token) return { Authorization: `Bearer ${session.access_token}` };
    if (profile?.tenantId) return { "X-Tenant-Id": profile.tenantId };
    return {};
  };
  const [documents, setDocuments] = useState<CaptureDocument[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchDocuments = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(`${API_URL}/api/captura/documents?limit=50`, {
        headers: authHeaders(),
      });
      if (res.ok) {
        const data: CaptureDocument[] = await res.json();
        setDocuments(data);
        return data;
      }
    } catch {
      // silent — polling will retry
    }
    return null;
  }, [session]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  useEffect(() => {
    const hasProcessing = documents.some(
      (d) => d.status === "UPLOADED" || d.status === "PROCESSING"
    );
    if (hasProcessing && !pollRef.current) {
      pollRef.current = setInterval(fetchDocuments, 3000);
    } else if (!hasProcessing && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [documents, fetchDocuments]);

  const handleFiles = async (files: FileList | File[]) => {
    const fileArr = Array.from(files);
    if (fileArr.length === 0) return;
    setUploading(true);
    setError(null);

    for (const file of fileArr) {
      const form = new FormData();
      form.append("file", file);
      try {
        const res = await fetch(`${API_URL}/api/captura/upload`, {
          method: "POST",
          headers: authHeaders(),
          body: form,
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.detail ?? `Error ${res.status}`);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Error inesperado");
      }
    }

    setUploading(false);
    await fetchDocuments();
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      handleFiles(e.dataTransfer.files);
    },
    [session],
  );

  const handleApprove = async (docId: string, cuenta?: string) => {
    setApprovingId(docId);
    try {
      const res = await fetch(`${API_URL}/api/captura/documents/${docId}/approve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify(cuenta ? { cuenta_aprobada: cuenta } : {}),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.detail ?? "Error al aprobar");
      }
    } catch {
      setError("No se pudo conectar con el servidor");
    }
    setApprovingId(null);
    await fetchDocuments();
  };

  const handleReject = async (docId: string) => {
    setApprovingId(docId);
    try {
      await fetch(`${API_URL}/api/captura/documents/${docId}/reject`, {
        method: "POST",
        headers: authHeaders(),
      });
    } catch {
      setError("No se pudo conectar con el servidor");
    }
    setApprovingId(null);
    await fetchDocuments();
  };

  const handleRetry = async (docId: string) => {
    try {
      await fetch(`${API_URL}/api/captura/documents/${docId}/retry`, {
        method: "POST",
        headers: authHeaders(),
      });
    } catch {
      setError("No se pudo reintentar");
    }
    await fetchDocuments();
  };

  const processing = documents.filter((d) =>
    ["UPLOADED", "PROCESSING", "FAILED"].includes(d.status)
  );
  const activeProcessing = documents.some((d) =>
    ["UPLOADED", "PROCESSING"].includes(d.status)
  );
  const pendingApproval = documents.filter((d) => d.status === "OCR_DONE");
  const selectedDoc = pendingApproval[0] ?? null;

  return (
    <div className="mx-auto max-w-[980px] space-y-5">
      {/* Header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1
            className="text-[30px] font-semibold text-[var(--olive)]"
            style={{ fontFamily: "'Fraunces', serif", margin: "0 0 4px" }}
          >
            Captura de compras
          </h1>
          <p className="text-[13.5px] text-[var(--olive-light)]">
            Las ventas viajan solas por SUNAT. El dolor son las compras: sube el
            documento y Crece lo procesa y clasifica.
          </p>
        </div>
      </div>

      {/* Dropzone */}
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer items-center gap-5 rounded-[18px] border-2 border-dashed p-[30px] transition-colors ${
          dragging
            ? "border-[var(--olive)] bg-[#E7FE7B]/20"
            : "border-[#CDD6C9] bg-white hover:border-[var(--olive-mid)]"
        }`}
      >
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--lime)]">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--olive)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4M8 8l4-4 4 4" />
            <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
          </svg>
        </div>
        <div className="flex-1">
          <div className="text-base font-semibold text-[var(--olive)]">
            Arrastra una foto o PDF de tu comprobante
          </div>
          <div className="mt-0.5 text-[13px] text-[var(--olive-light)]">
            Crece lee los datos por ti (OCR) y sugiere la cuenta contable.
            También puedes{" "}
            <strong className="text-[#637051]">enviarlo por el chat</strong>.
          </div>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          disabled={uploading}
          className="shrink-0 rounded-full bg-[var(--olive)] px-5 py-2.5 text-[13.5px] font-semibold text-[var(--ivory)] hover:opacity-90 disabled:opacity-50"
        >
          {uploading ? "Subiendo…" : "Subir documento"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button
            onClick={() => setError(null)}
            className="ml-2 font-semibold underline"
          >
            cerrar
          </button>
        </div>
      )}

      {/* Two-column grid */}
      {(processing.length > 0 || selectedDoc) && (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_1.25fr]">
          {/* Left: En proceso */}
          <Card className="p-[22px]">
            <h2 className="mb-4 text-[15px] font-semibold text-[var(--olive)]">
              En proceso
            </h2>
            {processing.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-[var(--olive-light)]">
                Sin documentos en proceso
              </p>
            ) : (
              <div className="flex flex-col gap-3.5">
                {processing.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded-[14px] border border-[#F0EEE7] p-3.5"
                  >
                    <div className="mb-3 flex items-center gap-3">
                      <div
                        className="flex h-[46px] w-[38px] shrink-0 items-center justify-center rounded-[7px] border border-[#E4DFD6]"
                        style={{
                          background:
                            "repeating-linear-gradient(135deg,#F0EEE7,#F0EEE7 5px,#F7F5EF 5px,#F7F5EF 10px)",
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13.5px] font-semibold text-[var(--olive)]">
                          {doc.filename}
                        </div>
                        <div className="text-[11.5px] text-[var(--olive-light)]">
                          {new Date(doc.created_at).toLocaleString("es-PE", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                      {doc.status === "FAILED" && (
                        <div className="flex shrink-0 gap-1.5">
                          <button
                            onClick={() => handleRetry(doc.id)}
                            className="rounded-md border border-[#F2D4CB] bg-white px-2 py-1 text-[10px] font-semibold text-[var(--terracotta)] hover:bg-red-50"
                          >
                            Reintentar
                          </button>
                          <button
                            onClick={() => handleReject(doc.id)}
                            className="rounded-md border border-[#E4E8DD] bg-white px-2 py-1 text-[10px] font-semibold text-[var(--olive-light)] hover:bg-gray-50"
                          >
                            Descartar
                          </button>
                        </div>
                      )}
                    </div>
                    <StepIndicator doc={doc} />
                    {doc.status === "FAILED" && doc.error_message && (
                      <p className="mt-2 text-[11px] text-[var(--terracotta)]">
                        {doc.error_message}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Right: Resultado */}
          <Card className="p-[22px]">
            {selectedDoc ? (
              <OcrResultPanel
                doc={selectedDoc}
                onApprove={handleApprove}
                onReject={handleReject}
                approving={approvingId === selectedDoc.id}
              />
            ) : activeProcessing ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="h-5 w-40 animate-pulse rounded bg-gray-100" />
                  <div className="h-6 w-28 animate-pulse rounded-full bg-gray-100" />
                </div>
                <div className="flex gap-4">
                  <div className="h-40 w-[120px] shrink-0 animate-pulse rounded-[10px] bg-gray-100" />
                  <div className="flex-1 space-y-3">
                    <div className="h-3 w-32 animate-pulse rounded bg-gray-100" />
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="flex justify-between">
                        <div className="h-3.5 w-20 animate-pulse rounded bg-gray-100" />
                        <div className="h-3.5 w-32 animate-pulse rounded bg-gray-100" />
                      </div>
                    ))}
                    <div className="border-t border-[#F4F1EC]" />
                    <div className="flex justify-between">
                      <div className="h-4 w-16 animate-pulse rounded bg-gray-200" />
                      <div className="h-4 w-24 animate-pulse rounded bg-gray-200" />
                    </div>
                  </div>
                </div>
                <div className="h-24 animate-pulse rounded-[14px] bg-[#F2F8E2]/50" />
                <p className="text-center text-[12px] text-[var(--olive-light)]">
                  Leyendo y clasificando el comprobante...
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="mb-3">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--olive-light)" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                    <path d="M14 2v6h6" />
                    <path d="M12 18v-6" />
                    <path d="m9 15 3-3 3 3" />
                  </svg>
                </div>
                <p className="text-[13px] text-[var(--olive-light)]">
                  Sube un comprobante para ver el resultado del OCR aquí
                </p>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Recently approved */}
      {documents.filter((d) => d.status === "APPROVED").length > 0 && (
        <Card className="overflow-hidden p-0">
          <div className="border-b border-[var(--muted)] px-5 py-3">
            <h2 className="text-[15px] font-semibold text-[var(--olive)]">
              Aprobados recientemente
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-[var(--muted)] bg-[var(--ivory)]">
                <tr>
                  {["Comprobante", "Proveedor", "Total", "Cuenta", "Estado"].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-[var(--olive-mid)]"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {documents
                  .filter((d) => d.status === "APPROVED")
                  .map((doc) => {
                    const ocr = doc.ocr_result;
                    return (
                      <tr
                        key={doc.id}
                        className="border-b border-[var(--muted)] hover:bg-[var(--ivory)]"
                      >
                        <td className="px-4 py-2.5 font-mono text-[var(--olive)]">
                          {ocr?.serie ?? "?"}-{ocr?.numero ?? "?"}
                        </td>
                        <td className="max-w-[200px] truncate px-4 py-2.5 text-[var(--olive)]">
                          {ocr?.razon_social_emisor ?? "—"}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-[var(--olive)]">
                          {ocr?.total != null
                            ? `S/ ${ocr.total.toLocaleString("es-PE", { minimumFractionDigits: 2 })}`
                            : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-[var(--olive-mid)]">
                          {doc.cuenta_aprobada ?? doc.cuenta_sugerida ?? "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-medium text-[#5E7A3E]">
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                            Aprobado
                          </span>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Empty state */}
      {documents.length === 0 && !uploading && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--olive-light)" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="mb-4 opacity-60">
            <path d="M4 7V5a2 2 0 0 1 2-2h2" />
            <path d="M16 3h2a2 2 0 0 1 2 2v2" />
            <path d="M20 17v2a2 2 0 0 1-2 2h-2" />
            <path d="M8 21H6a2 2 0 0 1-2-2v-2" />
            <path d="M4 12h16" />
          </svg>
          <p className="text-[15px] font-medium text-[var(--olive)]">
            Aún no has capturado comprobantes
          </p>
          <p className="mt-1 text-[13px] text-[var(--olive-light)]">
            Arrastra una foto o PDF arriba para comenzar
          </p>
        </div>
      )}
    </div>
  );
}
