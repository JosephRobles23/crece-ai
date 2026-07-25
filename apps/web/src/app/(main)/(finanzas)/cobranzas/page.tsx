"use client";

import { useState, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { Card } from "@crece/ui";

/* ─── Types ─────────────────────────────────────────────────────────── */
type Moneda = "PEN" | "USD";

type Comprobante = {
  id: string;
  serie: string;
  numero: string;
  fechaEmision: string;
  fechaVencimiento: string;
  importe: number;
  moneda: Moneda;
  diasVencido: number;
};

type ClienteDeudor = {
  id: string;
  nombre: string;
  ruc: string;
  email?: string;
  ejecutivo?: string;
  comprobantes: Comprobante[];
};

/* ─── Mock data ──────────────────────────────────────────────────────── */
const mockClientes: ClienteDeudor[] = [
  {
    id: "cl1", nombre: "CIA MINERA PODEROSA SA", ruc: "20137025354", email: "",
    ejecutivo: "Matthew Zegarra",
    comprobantes: [
      { id: "p1", serie: "F001", numero: "001366", fechaEmision: "2026-06-05", fechaVencimiento: "2026-06-20", importe: 65623.91, moneda: "PEN", diasVencido: 7 },
      { id: "p2", serie: "F001", numero: "001365", fechaEmision: "2026-06-03", fechaVencimiento: "2026-06-18", importe: 204037.31, moneda: "PEN", diasVencido: 9 },
      { id: "p3", serie: "F001", numero: "001362", fechaEmision: "2026-06-03", fechaVencimiento: "2026-06-18", importe: 204037.31, moneda: "PEN", diasVencido: 9 },
      { id: "p4", serie: "F001", numero: "001363", fechaEmision: "2026-06-03", fechaVencimiento: "2026-06-18", importe: 121416.15, moneda: "PEN", diasVencido: 9 },
      { id: "p5", serie: "F001", numero: "001364", fechaEmision: "2026-06-03", fechaVencimiento: "2026-06-18", importe: 43461.62, moneda: "PEN", diasVencido: 9 },
      { id: "p6", serie: "F001", numero: "001360", fechaEmision: "2026-05-28", fechaVencimiento: "2026-06-12", importe: 10293.76, moneda: "PEN", diasVencido: 15 },
      { id: "p7", serie: "F001", numero: "001355", fechaEmision: "2026-05-26", fechaVencimiento: "2026-06-25", importe: 36541.30, moneda: "PEN", diasVencido: 2 },
      { id: "p8", serie: "F001", numero: "001356", fechaEmision: "2026-05-26", fechaVencimiento: "2026-06-25", importe: 14761.80, moneda: "PEN", diasVencido: 2 },
      { id: "p9", serie: "F001", numero: "001357", fechaEmision: "2026-05-26", fechaVencimiento: "2026-06-25", importe: 22457.76, moneda: "PEN", diasVencido: 2 },
      { id: "p10", serie: "F001", numero: "001358", fechaEmision: "2026-05-26", fechaVencimiento: "2026-06-10", importe: 26304.94, moneda: "PEN", diasVencido: 17 },
    ],
  },
  {
    id: "cl2", nombre: "CABALLERO DIAZ FROILAN DEMETRIO", ruc: "10194120953", email: "",
    ejecutivo: "Matthew Zegarra",
    comprobantes: [
      { id: "q1", serie: "F001", numero: "001349", fechaEmision: "2026-05-16", fechaVencimiento: "2026-05-16", importe: 295.00, moneda: "PEN", diasVencido: 42 },
    ],
  },
  {
    id: "cl3", nombre: "DICOM DISEÑO Y CONSTRUCCION EN MINERIA SRL", ruc: "20602015735", email: "",
    ejecutivo: "Matthew Zegarra",
    comprobantes: [
      { id: "r1", serie: "F001", numero: "001370", fechaEmision: "2026-05-01", fechaVencimiento: "2026-05-30", importe: 4210.83, moneda: "USD", diasVencido: 28 },
    ],
  },
  {
    id: "cl4", nombre: "CONSTRUCTORA ANDINA EIRL", ruc: "20514444444", email: "",
    ejecutivo: "Matthew Zegarra",
    comprobantes: [
      { id: "s1", serie: "F001", numero: "001246", fechaEmision: "2026-05-15", fechaVencimiento: "2026-06-14", importe: 3200.00, moneda: "PEN", diasVencido: 13 },
      { id: "s2", serie: "F001", numero: "001247", fechaEmision: "2026-06-01", fechaVencimiento: "2026-06-15", importe: 1800.00, moneda: "PEN", diasVencido: 12 },
    ],
  },
];

/* ─── Helpers ────────────────────────────────────────────────────────── */
const fmtD = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("es-PE");
const fmtM = (v: number, m: Moneda) =>
  m === "USD"
    ? `US$ ${v.toLocaleString("es-PE", { minimumFractionDigits: 2 })}`
    : `S/ ${v.toLocaleString("es-PE", { minimumFractionDigits: 2 })}`;

/* ─── EmailPreview (panel derecho del modal) ────────────────────────── */
function EmailPreview({
  cliente, empresa, emailDe, emailPara, comprobantes,
}: {
  cliente: string; empresa: string; emailDe: string; emailPara: string; comprobantes: Comprobante[];
}) {
  const esMultiple = comprobantes.length > 1;
  const total = comprobantes.reduce((a, c) => (c.moneda === "PEN" ? a + c.importe : a), 0);

  return (
    <div className="bg-white rounded-xl border border-[var(--border)] overflow-hidden">
      {/* De / Para */}
      <div className="border-b border-[var(--border)] divide-y divide-[var(--border)]">
        <div className="px-5 py-3">
          <p className="text-[10px] text-[var(--olive-light)] font-semibold uppercase tracking-wide mb-1">De</p>
          <p className="text-sm text-[var(--olive-mid)]">{emailDe || "notificaciones@crece.pe"}</p>
        </div>
        <div className="px-5 py-3">
          <p className="text-[10px] text-[var(--olive-light)] font-semibold uppercase tracking-wide mb-1">Enviar a</p>
          <p className="text-sm text-[var(--olive)]">{emailPara || cliente}</p>
        </div>
      </div>

      {/* Body */}
      <div className="px-5 py-5 space-y-4">
        <p className="text-sm text-[var(--olive)]">
          Estimado <strong>{cliente}</strong>,
        </p>
        <p className="text-sm text-[var(--olive-mid)] leading-relaxed">
          Nos ponemos en contacto de parte de <strong>{empresa}</strong>, para recordarle
          que se {esMultiple ? "encuentran pendientes de pago los siguientes comprobantes" : "encuentra pendiente de pago el siguiente comprobante"}:
        </p>

        {esMultiple ? (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[var(--ivory)]">
                <th className="px-3 py-2 text-left text-[var(--olive-light)] font-semibold uppercase tracking-wide border-b border-[var(--border)]">Serie-Número</th>
                <th className="px-3 py-2 text-left text-[var(--olive-light)] font-semibold uppercase tracking-wide border-b border-[var(--border)]">Emisión</th>
                <th className="px-3 py-2 text-left text-[var(--olive-light)] font-semibold uppercase tracking-wide border-b border-[var(--border)]">Vencimiento</th>
                <th className="px-3 py-2 text-right text-[var(--olive-light)] font-semibold uppercase tracking-wide border-b border-[var(--border)]">Monto</th>
              </tr>
            </thead>
            <tbody>
              {comprobantes.map((c) => (
                <tr key={c.id} className="border-b border-[var(--border)]">
                  <td className="px-3 py-2.5 font-semibold text-[var(--olive)]">{c.serie}-{c.numero}</td>
                  <td className="px-3 py-2.5 text-[var(--olive-mid)]">{fmtD(c.fechaEmision)}</td>
                  <td className="px-3 py-2.5 text-[var(--olive-mid)]">{fmtD(c.fechaVencimiento)}</td>
                  <td className="px-3 py-2.5 font-bold text-[var(--olive)] text-right">{fmtM(c.importe, c.moneda)}</td>
                </tr>
              ))}
              {total > 0 && (
                <tr className="bg-[var(--ivory)]">
                  <td colSpan={3} className="px-3 py-2.5 font-semibold text-[var(--olive)] text-right">Total S/</td>
                  <td className="px-3 py-2.5 font-bold text-[var(--olive)] text-right">{fmtM(total, "PEN")}</td>
                </tr>
              )}
            </tbody>
          </table>
        ) : comprobantes[0] ? (
          <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] overflow-hidden">
            {[
              { label: "Número de comprobante", value: `${comprobantes[0].serie}-${comprobantes[0].numero}` },
              { label: "Fecha de emisión", value: fmtD(comprobantes[0].fechaEmision) },
              { label: "Fecha de vencimiento", value: fmtD(comprobantes[0].fechaVencimiento) },
              { label: "Monto", value: fmtM(comprobantes[0].importe, comprobantes[0].moneda), bold: true },
            ].map((r) => (
              <div key={r.label} className="flex items-center justify-between px-4 py-3">
                <span className={`text-sm ${r.bold ? "font-semibold text-[var(--olive)]" : "text-[var(--olive-mid)]"}`}>{r.label}</span>
                <span className="text-sm font-bold text-[var(--olive)]">{r.value}</span>
              </div>
            ))}
          </div>
        ) : null}

        <p className="text-sm text-[var(--olive-mid)]">Le agradecemos su pronta atención a este pago.</p>
        <p className="text-sm text-[var(--olive-mid)]">Saludos cordiales,</p>
        <p className="text-sm font-semibold text-[var(--olive)]">{empresa}</p>

        <div className="pt-3 border-t border-[var(--border)]">
          <span className="text-sm font-bold text-[var(--olive)]">
            Cre<span className="text-[#FF5733]">ce</span>
          </span>
          <p className="text-[10px] text-[var(--olive-light)] mt-0.5">Plataforma financiera para PYMEs peruanas</p>
        </div>
      </div>
    </div>
  );
}

/* ─── Modal Notificar ────────────────────────────────────────────────── */
function ModalNotificar({
  cliente, empresa, emailDe, onClose, onEnviado,
}: {
  cliente: ClienteDeudor; empresa: string; emailDe: string;
  onClose: () => void; onEnviado: () => void;
}) {
  const [emailPara, setEmailPara] = useState(cliente.email || "");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(cliente.comprobantes.map((c) => c.id))
  );
  const [enviando, setEnviando] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const esMultiple = cliente.comprobantes.length > 1;
  const selected = cliente.comprobantes.filter((c) => selectedIds.has(c.id));
  const allChecked = selected.length === cliente.comprobantes.length;

  const toggleAll = () => {
    if (allChecked) setSelectedIds(new Set());
    else setSelectedIds(new Set(cliente.comprobantes.map((c) => c.id)));
  };

  const toggle = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const handleEnviar = async () => {
    if (!emailPara || selected.length === 0) return;
    setEnviando(true);
    try {
      const res = await fetch("/api/cobranzas/notificar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: emailPara, cliente: cliente.nombre, empresa, comprobantes: selected }),
      });
      const data = await res.json();
      if (res.ok) {
        setToast({ msg: "Correo enviado exitosamente", ok: true });
        setTimeout(() => { onEnviado(); onClose(); }, 1800);
      } else {
        setToast({ msg: data.error || "Error al enviar", ok: false });
      }
    } catch {
      setToast({ msg: "Error de conexión", ok: false });
    } finally {
      setEnviando(false);
    }
  };

  const puedeEnviar = emailPara.includes("@") && selected.length > 0 && !enviando;

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-[60] px-5 py-3 rounded-xl shadow-lg text-sm font-semibold ${toast.ok ? "bg-[var(--olive)] text-[var(--ivory)]" : "bg-red-500 text-white"}`}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="flex items-center justify-center w-7 h-7 rounded-full text-[var(--olive-light)] hover:text-[var(--olive)] hover:bg-[var(--ivory)] transition text-lg font-bold"
          >
            ×
          </button>
          <h2 className="text-base font-bold text-[var(--olive)]">Notificar recordatorio de cobro</h2>
        </div>
        <button
          onClick={handleEnviar}
          disabled={!puedeEnviar}
          className="px-6 py-2 rounded-xl text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed bg-[var(--olive)] text-[var(--ivory)] hover:opacity-90"
        >
          {enviando ? "Enviando..." : "Enviar"}
        </button>
      </div>

      {/* Split panel */}
      <div className="flex flex-1 overflow-hidden">
        {/* LEFT — selección */}
        <div className="w-1/2 overflow-y-auto border-r border-[var(--border)] px-6 py-5 space-y-5">
          {/* Para */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-bold text-[var(--olive)]">
                {esMultiple ? "Destinatario(s):" : "Destinatario:"}
              </p>
              {esMultiple && (
                <button className="flex items-center gap-1 text-xs font-semibold text-[var(--olive)] border border-[var(--olive)] rounded-full px-3 py-1 hover:bg-[var(--olive)] hover:text-[var(--ivory)] transition">
                  CC +
                </button>
              )}
            </div>
            <input
              type="email"
              placeholder="Para: correo@empresa.com"
              value={emailPara}
              onChange={(e) => setEmailPara(e.target.value)}
              className="w-full border-2 border-[var(--olive-light)] rounded-xl px-4 py-2.5 text-sm text-[var(--olive)] focus:outline-none focus:border-[var(--olive)] placeholder:text-[var(--olive-light)]"
            />
          </div>

          {/* Comprobantes */}
          <div>
            <h3 className="text-sm font-bold text-[var(--olive)] mb-3">
              {esMultiple ? "Selecciona los comprobantes a cobrar" : "Comprobante a cobrar"}
            </h3>
            <div className="rounded-xl border border-[var(--border)] overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-[var(--ivory)]">
                  <tr>
                    {esMultiple && (
                      <th className="px-4 py-3 w-10">
                        <input
                          type="checkbox"
                          checked={allChecked}
                          onChange={toggleAll}
                          className="accent-[var(--olive)] w-4 h-4"
                        />
                      </th>
                    )}
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Serie-Número</th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Emisión</th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Vencimiento</th>
                    <th className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Monto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {cliente.comprobantes.map((c) => {
                    const checked = selectedIds.has(c.id);
                    return (
                      <tr
                        key={c.id}
                        onClick={() => esMultiple && toggle(c.id)}
                        className={`transition-colors ${esMultiple ? "cursor-pointer" : ""} ${checked && esMultiple ? "bg-[var(--lime)]/10" : "hover:bg-[var(--ivory)]"}`}
                      >
                        {esMultiple && (
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggle(c.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="accent-[var(--olive)] w-4 h-4"
                            />
                          </td>
                        )}
                        <td className="px-4 py-3 font-semibold text-[var(--olive)]">{c.serie}-{c.numero}</td>
                        <td className="px-4 py-3 text-[var(--olive-mid)]">{fmtD(c.fechaEmision)}</td>
                        <td className="px-4 py-3 text-[var(--olive-mid)]">{fmtD(c.fechaVencimiento)}</td>
                        <td className="px-4 py-3 font-bold text-[var(--olive)] text-right">{fmtM(c.importe, c.moneda)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {esMultiple && (
              <p className="text-xs text-[var(--olive-light)] mt-2">
                {selected.length} de {cliente.comprobantes.length} seleccionados
              </p>
            )}
          </div>
        </div>

        {/* RIGHT — preview del correo */}
        <div className="w-1/2 overflow-y-auto bg-[var(--ivory)] px-6 py-5">
          <h3 className="text-sm font-bold text-[var(--olive)] mb-4">Vista previa del correo</h3>
          {selected.length > 0 ? (
            <EmailPreview
              cliente={cliente.nombre}
              empresa={empresa}
              emailDe={emailDe}
              emailPara={emailPara}
              comprobantes={selected}
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-48 text-[var(--olive-light)] text-sm gap-2">
              <span className="text-2xl">📋</span>
              Selecciona al menos un comprobante
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── ClienteRow (fila expandible) ───────────────────────────────────── */
function ClienteRow({
  cliente, expanded, onToggle, onNotificar,
}: {
  cliente: ClienteDeudor; expanded: boolean;
  onToggle: () => void; onNotificar: () => void;
}) {
  return (
    <div className="border-b border-[var(--border)] last:border-b-0">
      {/* Header row */}
      <div className="flex items-center gap-4 px-5 py-4 hover:bg-[var(--ivory)] transition-colors">
        <div className="flex-1 min-w-0">
          <p className="font-bold text-[var(--olive)] text-sm">{cliente.nombre}</p>
          <p className="text-xs text-[var(--olive-light)] mt-0.5">RUC: {cliente.ruc}</p>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onNotificar(); }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-[var(--olive)] text-[var(--olive)] text-xs font-bold hover:bg-[var(--olive)] hover:text-[var(--ivory)] transition shrink-0"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect width="20" height="16" x="2" y="4" rx="2" />
            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
          </svg>
          Notificar
        </button>
        <button
          onClick={onToggle}
          className="p-1.5 rounded-lg text-[var(--olive-light)] hover:text-[var(--olive)] hover:bg-[var(--muted)]/30 transition"
        >
          <svg
            width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            className={`transition-transform ${expanded ? "rotate-180" : ""}`}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-[var(--border)] bg-[var(--ivory)] px-5 py-3">
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="py-2 text-left text-[var(--olive-light)] font-semibold uppercase tracking-wide">Serie-Número</th>
                <th className="py-2 text-left text-[var(--olive-light)] font-semibold uppercase tracking-wide">Emisión</th>
                <th className="py-2 text-left text-[var(--olive-light)] font-semibold uppercase tracking-wide">Vencimiento</th>
                <th className="py-2 text-left text-[var(--olive-light)] font-semibold uppercase tracking-wide">Días vencido</th>
                <th className="py-2 text-right text-[var(--olive-light)] font-semibold uppercase tracking-wide">Monto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {cliente.comprobantes.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 font-semibold text-[var(--olive)]">{c.serie}-{c.numero}</td>
                  <td className="py-2.5 text-[var(--olive-mid)]">{fmtD(c.fechaEmision)}</td>
                  <td className="py-2.5 text-[var(--olive-mid)]">{fmtD(c.fechaVencimiento)}</td>
                  <td className="py-2.5">
                    <span className="font-bold text-red-500">+{c.diasVencido} días</span>
                  </td>
                  <td className="py-2.5 font-bold text-[var(--olive)] text-right">{fmtM(c.importe, c.moneda)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ─── Page ───────────────────────────────────────────────────────────── */
export default function CobranzasPage() {
  const { profile } = useAuth();
  const empresa = (profile as { razonSocial?: string } | null)?.razonSocial || "Crece";
  const emailDe = process.env.NEXT_PUBLIC_SMTP_FROM_DISPLAY || "notificaciones@crece.pe";

  const [expanded, setExpanded] = useState<string | null>(null);
  const [modalCliente, setModalCliente] = useState<ClienteDeudor | null>(null);
  const [enviados, setEnviados] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [filtroCliente, setFiltroCliente] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  /* KPIs */
  const allComp = mockClientes.flatMap((c) => c.comprobantes);
  const montoS = allComp.filter((c) => c.moneda === "PEN").reduce((a, c) => a + c.importe, 0);
  const montoD = allComp.filter((c) => c.moneda === "USD").reduce((a, c) => a + c.importe, 0);
  const pendientes = mockClientes.reduce((a, c) => a + c.comprobantes.length, 0);

  const clientes = useMemo(() =>
    mockClientes.filter((c) => {
      if (filtroCliente && !c.nombre.toLowerCase().includes(filtroCliente.toLowerCase())) return false;
      return true;
    }),
    [filtroCliente]);

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[var(--olive)] text-[var(--ivory)] px-5 py-3 rounded-xl shadow-lg text-sm font-semibold">
          {toast}
        </div>
      )}

      {/* Modal */}
      {modalCliente && (
        <ModalNotificar
          cliente={modalCliente}
          empresa={empresa}
          emailDe={emailDe}
          onClose={() => setModalCliente(null)}
          onEnviado={() => { setEnviados((v) => v + 1); showToast("Correo enviado exitosamente"); }}
        />
      )}

      {/* Header */}
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold text-[var(--olive)]" style={{ fontFamily: "IBM Plex Sans, system-ui, sans-serif" }}>
          Cobranzas
        </h1>
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-[var(--success-bg)] text-[var(--success)]">
          Cuentas por cobrar
        </span>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs text-[var(--olive-light)] font-semibold uppercase tracking-wide">Monto vencido S/</p>
          <p className="text-2xl font-extrabold text-[var(--olive)] mt-1">
            S/ {montoS.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--olive-light)] font-semibold uppercase tracking-wide">Monto vencido $</p>
          <p className="text-2xl font-extrabold text-[var(--olive)] mt-1">
            US$ {montoD.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--olive-light)] font-semibold uppercase tracking-wide">Recordatorios enviados</p>
          <p className="text-2xl font-extrabold text-[var(--success)] mt-1">{enviados}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--olive-light)] font-semibold uppercase tracking-wide">Recordatorios pendientes</p>
          <p className="text-2xl font-extrabold text-[var(--gold)] mt-1">{pendientes - enviados}</p>
        </Card>
      </div>

      {/* Cliente filter */}
      <div className="flex gap-3">
        <select
          value={filtroCliente}
          onChange={(e) => setFiltroCliente(e.target.value)}
          className="border border-[var(--muted)] rounded-xl px-3 py-2 text-sm text-[var(--olive-mid)] focus:outline-none min-w-[160px]"
        >
          <option value="">Cliente</option>
          {mockClientes.map((c) => <option key={c.id} value={c.nombre}>{c.nombre}</option>)}
        </select>
      </div>

      {/* Content */}
      <Card className="p-0 overflow-hidden">
        {clientes.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-[var(--olive-light)]">No hay clientes con deuda vencida.</p>
        ) : (
          clientes.map((c) => (
            <ClienteRow
              key={c.id}
              cliente={c}
              expanded={expanded === c.id}
              onToggle={() => setExpanded(expanded === c.id ? null : c.id)}
              onNotificar={() => setModalCliente(c)}
            />
          ))
        )}
      </Card>
    </div>
  );
}