"use client";

import { useState, useMemo, useCallback } from "react";
import { Card } from "@krece/ui";
import type { Movimiento, TipoMovimiento, EstadoConciliacion, SugerenciaConciliacion, AdicionalConciliacion } from "@/types/conciliacion";
import { mockIngresos, mockEgresos, mockComprobantes, kpisIngresos, kpisEgresos } from "@/lib/mock/conciliacion";
import { PanelConciliacion } from "@/components/conciliacion/PanelConciliacion";
import { ModalRegistrar } from "@/components/conciliacion/ModalRegistrar";
import { ModalImportar } from "@/components/conciliacion/ModalImportar";
import { ModalConciliacionRapida } from "@/components/conciliacion/ModalConciliacionRapida";
import { ModalCelebracion } from "@/components/conciliacion/ModalCelebracion";

type TipoTab = "conciliar" | "todos";

const fmt = (v: number) => `S/ ${v.toLocaleString("es-PE", { minimumFractionDigits: 2 })}`;

const BADGE: Record<EstadoConciliacion, { label: string; className: string }> = {
  pendiente: { label: "Pendiente", className: "bg-[var(--gold-bg)] text-[var(--gold)]" },
  conciliado: { label: "Conciliado", className: "bg-[var(--success-bg)] text-[var(--success)]" },
  parcial: { label: "Parcial", className: "bg-[var(--muted)] text-[var(--olive-mid)]" },
  oculto: { label: "Oculto", className: "bg-gray-100 text-gray-500" },
};

export default function ConciliacionPage() {
  const [tipoActivo, setTipoActivo] = useState<TipoMovimiento>("ingreso");
  const [tab, setTab] = useState<TipoTab>("conciliar");
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<EstadoConciliacion | "">("");
  const [mostrarUSD, setMostrarUSD] = useState(false);

  const [ingresos, setIngresos] = useState<Movimiento[]>(mockIngresos);
  const [egresos, setEgresos] = useState<Movimiento[]>(mockEgresos);

  const [panelId, setPanelId] = useState<string | null>(null);
  const [modalRegistrar, setModalRegistrar] = useState(false);
  const [modalImportar, setModalImportar] = useState(false);
  const [modalRapida, setModalRapida] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [celebracion, setCelebracion] = useState<{ pendientes: number; total: number } | null>(null);

  const esIngreso = tipoActivo === "ingreso";
  const movimientosBase = esIngreso ? ingresos : egresos;
  const kpis = esIngreso ? kpisIngresos : kpisEgresos;
  const tc = kpis.tcReferencial;

  const movimientosFiltrados = useMemo(() => {
    let lista = movimientosBase;
    if (tab === "conciliar") lista = lista.filter((m) => m.estado === "pendiente");
    if (busqueda) lista = lista.filter((m) => m.operacion.includes(busqueda) || (m.ordenante ?? "").toLowerCase().includes(busqueda.toLowerCase()) || (m.beneficiario ?? "").toLowerCase().includes(busqueda.toLowerCase()));
    if (filtroEstado) lista = lista.filter((m) => m.estado === filtroEstado);
    return lista;
  }, [movimientosBase, tab, busqueda, filtroEstado]);

  const pendientesCount = movimientosBase.filter((m) => m.estado === "pendiente").length;
  const totalCount = movimientosBase.length;
  const conciliadosCount = movimientosBase.filter((m) => m.estado === "conciliado").length;
  const pctConciliado = totalCount > 0 ? Math.round((conciliadosCount / totalCount) * 100) : 0;
  const importePendiente = movimientosBase.filter((m) => m.estado === "pendiente").reduce((a, m) => a + m.importe, 0);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const movimientoSeleccionado = panelId ? movimientosBase.find((m) => m.id === panelId) ?? null : null;

  const setMovimientos = esIngreso ? setIngresos : setEgresos;

  const handleRegistrar = useCallback((datos: Omit<Movimiento, "id" | "estado" | "comprobantes">) => {
    const nuevo: Movimiento = { ...datos, id: `m${Date.now()}`, estado: "pendiente", comprobantes: [] };
    setMovimientos((prev) => [nuevo, ...prev]);
    showToast("Movimiento registrado exitosamente");
  }, [setMovimientos]);

  const handleConciliar = useCallback((movimientoId: string, comprobanteIds: string[], _adicionales: AdicionalConciliacion[], _obs: string) => {
    const estado: EstadoConciliacion = comprobanteIds.length > 0 ? "conciliado" : "parcial";
    setMovimientos((prev) => {
      const next = prev.map((m) => m.id === movimientoId ? { ...m, estado, comprobantes: comprobanteIds } : m);
      const pendientes = next.filter((m) => m.estado === "pendiente").length;
      setCelebracion({ pendientes, total: next.length });
      return next;
    });
    setPanelId(null);
  }, [setMovimientos]);

  const handleConciliacionRapida = useCallback((matches: SugerenciaConciliacion[]) => {
    setMovimientos((prev) => prev.map((m) => {
      const match = matches.find((s) => s.movimiento.id === m.id);
      return match ? { ...m, estado: "conciliado", comprobantes: [match.comprobante.id] } : m;
    }));
    showToast(`${matches.length} movimiento(s) conciliados correctamente`);
  }, [setMovimientos]);

  const importeDisplay = (v: number) => mostrarUSD ? `$ ${(v / tc).toLocaleString("es-PE", { minimumFractionDigits: 2 })}` : fmt(v);

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[var(--olive)] text-[var(--ivory)] px-5 py-3 rounded-xl shadow-lg text-sm font-semibold animate-in fade-in slide-in-from-bottom-2">
          {toast}
        </div>
      )}

      {/* Modal celebración post-conciliación */}
      {celebracion && (
        <ModalCelebracion
          pendientesRestantes={celebracion.pendientes}
          totalMovimientos={celebracion.total}
          onClose={() => setCelebracion(null)}
        />
      )}

      {/* Panel de conciliación drawer */}
      {movimientoSeleccionado && (
        <PanelConciliacion
          movimiento={movimientoSeleccionado}
          comprobantes={mockComprobantes}
          onClose={() => setPanelId(null)}
          onConciliar={handleConciliar}
        />
      )}

      {/* Modales */}
      {modalRegistrar && (
        <ModalRegistrar tipo={tipoActivo} onClose={() => setModalRegistrar(false)} onRegistrar={handleRegistrar} />
      )}
      {modalImportar && (
        <ModalImportar onClose={() => setModalImportar(false)} onImportar={() => showToast("Archivo importado. Los movimientos se están procesando.")} />
      )}
      {modalRapida && (
        <ModalConciliacionRapida
          movimientos={movimientosBase}
          comprobantes={mockComprobantes}
          onClose={() => setModalRapida(false)}
          onConciliar={handleConciliacionRapida}
        />
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-[var(--olive)]" style={{ fontFamily: "IBM Plex Sans, system-ui, sans-serif" }}>
            Movimientos
          </h1>
          <span className={`px-3 py-1 rounded-full text-xs font-bold ${esIngreso ? "bg-[var(--success-bg)] text-[var(--success)]" : "bg-[var(--gold-bg)] text-[var(--gold)]"}`}>
            {esIngreso ? "Cuentas por cobrar" : "Cuentas por pagar"}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setModalRapida(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--muted)] text-sm font-semibold text-[var(--olive-mid)] hover:bg-[var(--ivory)] transition"
          >
            ⚡ Conciliación rápida
          </button>
          <button
            onClick={() => setModalImportar(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--muted)] text-sm font-semibold text-[var(--olive-mid)] hover:bg-[var(--ivory)] transition"
          >
            ↑ Importar
          </button>
          <button
            onClick={() => setModalRegistrar(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--olive)] text-[var(--ivory)] text-sm font-semibold hover:opacity-90 transition"
          >
            + Registrar {esIngreso ? "ingreso" : "egreso"}
          </button>
        </div>
      </div>

      {/* Tipo toggle */}
      <div className="flex gap-1 bg-[var(--ivory)] rounded-xl border border-[var(--border)] p-1 w-fit">
        {(["ingreso", "egreso"] as TipoMovimiento[]).map((t) => (
          <button
            key={t}
            onClick={() => { setTipoActivo(t); setTab("conciliar"); setBusqueda(""); setFiltroEstado(""); }}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition ${tipoActivo === t ? "bg-white shadow text-[var(--olive)]" : "text-[var(--olive-mid)] hover:text-[var(--olive)]"}`}
          >
            {t === "ingreso" ? "Ingresos" : "Egresos"}
          </button>
        ))}
      </div>

      {/* Tabs */}
      <div className="border-b border-[var(--border)]">
        <div className="flex gap-6">
          {(["conciliar", "todos"] as TipoTab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`pb-3 text-sm font-semibold border-b-2 transition ${tab === t ? "border-[var(--olive)] text-[var(--olive)]" : "border-transparent text-[var(--olive-mid)] hover:text-[var(--olive)]"}`}
            >
              {t === "conciliar" ? `Conciliar ${esIngreso ? "ingresos" : "egresos"}` : `Todos los ${esIngreso ? "ingresos" : "egresos"}`}
            </button>
          ))}
        </div>
      </div>

      {/* Filtros fecha */}
      <div className="flex flex-wrap items-center gap-3">
        <select className="border border-[var(--muted)] rounded-lg px-3 py-2 text-sm text-[var(--olive)] focus:outline-none min-w-[160px]">
          <option>Todas las cuentas</option>
          <option>BCP CTA(S/) **0012</option>
          <option>BBVA CTA(S/) **3341</option>
        </select>
        <div className="flex gap-2">
          {["Esta semana", "Este mes", "Últimos 30 días"].map((p) => (
            <button key={p} className={`px-4 py-2 rounded-full border text-sm font-medium transition ${p === "Últimos 30 días" ? "bg-[var(--olive)] text-[var(--ivory)] border-[var(--olive)]" : "border-[var(--muted)] text-[var(--olive-mid)] hover:border-[var(--olive-mid)]"}`}>
              {p}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <div className="flex items-center gap-1 text-xs text-[var(--olive-light)]">
            <span>Desde</span>
            <input type="date" defaultValue="2026-05-27" className="border border-[var(--muted)] rounded-lg px-2 py-1.5 text-xs text-[var(--olive)] focus:outline-none" />
          </div>
          <span className="text-[var(--olive-light)]">→</span>
          <div className="flex items-center gap-1 text-xs text-[var(--olive-light)]">
            <span>Hasta</span>
            <input type="date" defaultValue="2026-06-26" className="border border-[var(--muted)] rounded-lg px-2 py-1.5 text-xs text-[var(--olive)] focus:outline-none" />
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4">
          <p className="text-xs font-semibold text-[var(--olive-light)] uppercase tracking-wide">Total de operaciones</p>
          <p className="text-3xl font-extrabold text-[var(--olive)] mt-1">{kpis.totalOperaciones}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-[var(--olive-light)] uppercase tracking-wide">Importe total S/</p>
          <p className="text-3xl font-extrabold text-[var(--olive)] mt-1">{fmt(kpis.importeTotal)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-[var(--olive-light)] uppercase tracking-wide">Total consolidado</p>
          <div className="flex items-center gap-3 mt-1">
            <p className="text-2xl font-extrabold text-[var(--olive)]">{importeDisplay(kpis.importeTotal)}</p>
            <button
              onClick={() => setMostrarUSD(!mostrarUSD)}
              className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold transition ${mostrarUSD ? "bg-[var(--muted)] text-[var(--olive-mid)]" : "bg-[var(--olive)] text-[var(--ivory)]"}`}
            >
              <span>S/</span><span>$</span>
            </button>
          </div>
          <p className="text-xs text-[var(--olive-light)] mt-0.5">TC referencial: $ {tc}</p>
        </Card>
      </div>

      {/* Banner progreso — solo en tab Conciliar */}
      {tab === "conciliar" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2 flex items-center gap-4 bg-[var(--ivory)] border border-[var(--border)] rounded-xl px-5 py-4">
            <span className="text-2xl">⏱</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[var(--olive)]">
                {pendientesCount} {esIngreso ? "ingresos" : "egresos"} por conciliar.
              </p>
              <div className="mt-2 h-2 w-full rounded-full bg-[var(--muted)] overflow-hidden">
                <div className="h-full rounded-full bg-[var(--olive)] transition-all duration-500" style={{ width: `${pctConciliado}%` }} />
              </div>
              <p className="text-xs text-[var(--olive-light)] mt-1">{pctConciliado}% conciliado</p>
            </div>
          </div>
          <Card className="p-4">
            <p className="text-xs font-semibold text-[var(--olive-light)] uppercase tracking-wide">S/ por conciliar</p>
            <p className="text-2xl font-extrabold text-[var(--olive)] mt-1">{fmt(importePendiente)}</p>
          </Card>
        </div>
      )}

      {/* Filtros de búsqueda */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--olive-light)]" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Operación"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="pl-8 pr-3 py-2 border border-[var(--muted)] rounded-xl text-sm text-[var(--olive)] focus:outline-none focus:border-[var(--olive)] w-44"
          />
        </div>
        <select className="border border-[var(--muted)] rounded-xl px-3 py-2 text-sm text-[var(--olive-mid)] focus:outline-none">
          <option value="">{esIngreso ? "Ordenante" : "Beneficiario"}</option>
          {esIngreso
            ? ["CIA MINERA PODEROSA S A", "SANDRA PAOLA CONTRERAS", "JHONATAN EDSON RIQUEZ"].map((o) => <option key={o}>{o}</option>)
            : ["TRANSPORTES RIMAC SRL", "LOGISTICA ANDINA EIRL"].map((o) => <option key={o}>{o}</option>)
          }
        </select>
        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value as EstadoConciliacion | "")}
          className="border border-[var(--muted)] rounded-xl px-3 py-2 text-sm text-[var(--olive-mid)] focus:outline-none"
        >
          <option value="">Estado conciliación</option>
          <option value="pendiente">Pendiente</option>
          <option value="conciliado">Conciliado</option>
          <option value="parcial">Parcial</option>
        </select>
        <div className="ml-auto flex gap-2">
          <button className="p-2 rounded-xl border border-[var(--muted)] text-[var(--olive-mid)] hover:bg-[var(--ivory)] transition" title="Refrescar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 .49-4.5" />
            </svg>
          </button>
          <button
            onClick={() => showToast("Función próximamente disponible")}
            className="flex items-center gap-2 px-3 py-2 border border-[var(--muted)] rounded-xl text-sm font-semibold text-[var(--olive-mid)] hover:bg-[var(--ivory)] transition"
          >
            ↓ Descargar en Excel
          </button>
        </div>
      </div>

      {/* Tabla */}
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[var(--ivory)] border-b border-[var(--border)]">
              <tr>
                {tab === "conciliar" && <th className="px-4 py-3 w-10"><input type="checkbox" className="accent-[var(--olive)]" /></th>}
                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)] whitespace-nowrap">Fecha de pago</th>
                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Operación</th>
                {esIngreso
                  ? <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Ordenante</th>
                  : <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Beneficiario</th>
                }
                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Descripción</th>
                {esIngreso
                  ? <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)] whitespace-nowrap">Cta. Destino</th>
                  : <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)] whitespace-nowrap">Cta. Origen</th>
                }
                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Importe</th>
                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Estado</th>
                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)] whitespace-nowrap">Comprobante(s)</th>
                <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[var(--olive-light)]">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {movimientosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-sm text-[var(--olive-light)]">
                    No hay movimientos para mostrar.
                  </td>
                </tr>
              ) : (
                movimientosFiltrados.map((m) => {
                  const badge = BADGE[m.estado];
                  const cta = esIngreso ? m.ctaDestino : m.ctaOrigen;
                  return (
                    <tr key={m.id} className="hover:bg-[var(--ivory)] transition-colors">
                      {tab === "conciliar" && (
                        <td className="px-4 py-3">
                          <input type="checkbox" className="accent-[var(--olive)]" />
                        </td>
                      )}
                      <td className="px-4 py-3 font-semibold text-[var(--olive)] whitespace-nowrap">
                        {new Date(m.fecha + "T00:00:00").toLocaleDateString("es-PE")}
                      </td>
                      <td className="px-4 py-3 text-[var(--olive-mid)]">{m.operacion}</td>
                      <td className="px-4 py-3 text-[var(--olive-mid)] max-w-[140px] truncate">
                        {(esIngreso ? m.ordenante : m.beneficiario) ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-[var(--olive-mid)] max-w-[180px] truncate">{m.descripcion}</td>
                      <td className="px-4 py-3 text-[var(--olive-mid)] whitespace-nowrap">{cta ?? "—"}</td>
                      <td className="px-4 py-3 font-bold text-[var(--olive)] whitespace-nowrap">{fmt(m.importe)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--olive-light)]">
                        {m.comprobantes.length > 0 ? `${m.comprobantes.length} asignado(s)` : "Sin asociar"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {m.estado === "pendiente" && (
                            <button
                              onClick={() => setPanelId(m.id)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--olive)] text-[var(--olive)] text-xs font-semibold hover:bg-[var(--olive)] hover:text-[var(--ivory)] transition"
                            >
                              ⇄ Conciliar
                            </button>
                          )}
                          <button className="p-1.5 rounded-lg text-[var(--olive-light)] hover:text-[var(--olive)] hover:bg-[var(--ivory)] transition" title="Más opciones">
                            ⋮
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

        <div className="border-t border-[var(--border)] px-4 py-2 text-xs text-[var(--olive-light)]">
          {movimientosFiltrados.length} resultado{movimientosFiltrados.length !== 1 ? "s" : ""} ·{" "}
          {tab === "conciliar" ? `${pendientesCount} sugerencia${pendientesCount !== 1 ? "s" : ""} pendiente${pendientesCount !== 1 ? "s" : ""}` : `${totalCount} total`}
        </div>
      </Card>
    </div>
  );
}
