"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { api } from "@/lib/api-client";
import { Card, AlertCard } from "@krece/ui";
import { CashflowChart } from "@/components/cashflow-chart";
import { useAuth } from "@/lib/auth-context";

interface CashflowData {
  entries: {
    date: string;
    projected: number;
    actual: number;
    category: string;
  }[];
  alerts: {
    alert_type: string;
    severity: string;
    message: string;
    date: string;
    deficit: number;
  }[];
}

interface AgingData {
  buckets: {
    range: string;
    total: number;
    count: number;
  }[];
}

export default function InicioPage() {
  const { user, session } = useAuth();
  const [cashflow, setCashflow] = useState<CashflowData | null>(null);
  const [aging, setAging] = useState<AgingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showBalance, setShowBalance] = useState(true);

  const displayName = user?.user_metadata?.full_name
    ?? user?.email?.split("@")[0]
    ?? "Usuario";

  const authHeaders = (): Record<string, string> => {
    if (session?.access_token) return { Authorization: `Bearer ${session.access_token}` };
    return { "X-Tenant-Id": "a1111111-1111-1111-1111-111111111111" };
  };

  useEffect(() => {
    async function fetchData() {
      try {
        const [cfRes, agingRes] = await Promise.all([
          api.GET("/api/finance/cashflow", { headers: authHeaders() }),
          api.GET("/api/finance/aging", { headers: authHeaders() }),
        ]);

        if (cfRes.error || agingRes.error) {
          throw new Error("Error al obtener los datos de finanzas");
        }

        setCashflow(cfRes.data as CashflowData);
        setAging(agingRes.data as AgingData);
      } catch (err: any) {
        setError(err.message || "Error desconocido");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [session]);

  const metrics = useMemo(() => {
    if (!cashflow || !aging) return { balance: 0, AReceivable: 0, APayable: 0 };
    let balance = 0;
    for (const e of cashflow.entries) {
      if (e.category === "VENTAS") balance += e.actual;
      else balance -= e.actual;
    }
    const AReceivable = aging.buckets.reduce((sum, b) => sum + b.total, 0);
    const APayable = cashflow.entries.reduce((sum, e) => {
      if (e.category !== "VENTAS") return sum + e.projected;
      return sum;
    }, 0);
    return { balance, AReceivable, APayable };
  }, [cashflow, aging]);

  const aggregates = useMemo(() => {
    if (!cashflow) return { actualInflow: 0, actualOutflow: 0 };
    let actualInflow = 0;
    let actualOutflow = 0;
    for (const e of cashflow.entries) {
      if (e.category === "VENTAS") actualInflow += e.actual;
      else actualOutflow += e.actual;
    }
    return { actualInflow, actualOutflow };
  }, [cashflow]);

  const lastTransactions = useMemo(() => {
    if (!cashflow) return [];
    return [...cashflow.entries]
      .filter(e => e.actual > 0)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);
  }, [cashflow]);

  const fmt = (v: number, decimals = 2) =>
    `S/ ${v.toLocaleString("es-PE", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;

  if (loading) {
    return (
      <div className="flex h-[50vh] flex-col items-center justify-center gap-2">
        <div className="h-6 w-6 animate-spin rounded-full border-3 border-[var(--lime)] border-t-transparent" />
        <p className="text-xs font-semibold text-[var(--olive-mid)]">Cargando panel...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <AlertCard variant="danger" title="Error en el Servidor" description={error} icon="❌" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--olive)]">
          ¡Hola {displayName}!
        </h1>
        <p className="mt-0.5 text-xs text-[var(--olive-light)]">
          Resumen ejecutivo del estado financiero de tu empresa.
        </p>
      </div>

      {/* Learning CTA */}
      <Link href="/aprendizaje" className="group block">
        <div
          className="relative overflow-hidden rounded-xl px-5 py-4 transition-shadow hover:shadow-md"
          style={{ background: "linear-gradient(135deg, #1DA85A 0%, #0D2E1A 100%)" }}
        >
          <div className="relative z-10 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-xl">
              🎓
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-bold text-white">¡Aprende a dominar tu negocio!</h3>
              <p className="text-[10px] text-white/80">
                Cursos interactivos sobre formalización, comprobantes, SUNAT y más.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[11px] font-bold text-[#1DA85A] transition group-hover:bg-[var(--lime)] group-hover:text-[var(--olive)]">
              Ir al Centro
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
              </svg>
            </div>
          </div>
        </div>
      </Link>

      {/* Alert */}
      {cashflow?.alerts && cashflow.alerts.length > 0 && (
        <div className="rounded-lg border-l-4 border-[var(--terracotta)] bg-[var(--terracotta-bg)] px-4 py-2.5">
          <p className="text-xs font-bold text-[var(--terracotta)]">⚠️ ¡Alerta de Liquidez!</p>
          <p className="text-[11px] text-[var(--terracotta)]/80">{cashflow.alerts[0].message}</p>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Left: Wallet + Movements */}
        <div className="space-y-4 lg:col-span-1">
          {/* Billetera */}
          <Card className="flex h-[160px] flex-col justify-between p-4">
            <div>
              <div className="flex items-center justify-between text-[var(--olive-light)]">
                <span className="text-[10px] font-bold uppercase tracking-wider">📁 Billetera</span>
                <button
                  onClick={() => setShowBalance(!showBalance)}
                  className="rounded p-0.5 text-[var(--olive-light)] transition hover:bg-slate-50 hover:text-[var(--olive)]"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {showBalance ? (
                      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68M6.61 6.61A13.52 13.52 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61M2 2l20 20" />
                    ) : (
                      <><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>
                    )}
                  </svg>
                </button>
              </div>
              <p className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--olive)]">
                {showBalance ? fmt(metrics.balance) : "S/ ••••••"}
              </p>
              <p className="mt-0.5 text-[9px] text-[var(--olive-light)]">Saldo en cuentas de banco</p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link href="/flujo-de-caja" className="flex h-7 items-center justify-center rounded-lg bg-[var(--lime)] text-[10px] font-semibold text-white transition hover:opacity-90">
                Ver Flujo
              </Link>
              <Link href="/conciliacion" className="flex h-7 items-center justify-center rounded-lg border border-[var(--border)] text-[10px] font-semibold text-[var(--olive-mid)] transition hover:bg-slate-50">
                Conciliar
              </Link>
            </div>
          </Card>

          {/* Movimientos */}
          <Card className="p-4">
            <h3 className="mb-3 text-[10px] font-bold uppercase tracking-wider text-[var(--olive-light)]">
              Movimientos Realizados
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--success-bg)] text-[var(--success)]">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" /><polyline points="19 12 12 19 5 12" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-[var(--olive-mid)]">Abonos (Ingresos)</p>
                    <p className="text-[9px] text-[var(--olive-light)]">Ventas reales cobradas</p>
                  </div>
                </div>
                <p className="text-xs font-bold text-[var(--success)]">{fmt(aggregates.actualInflow)}</p>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--terracotta-bg)] text-[var(--terracotta)]">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="19" x2="12" y2="5" /><polyline points="5 12 12 5 19 12" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-[var(--olive-mid)]">Cargos (Egresos)</p>
                    <p className="text-[9px] text-[var(--olive-light)]">Proveedores y otros pagos</p>
                  </div>
                </div>
                <p className="text-xs font-bold text-[var(--terracotta)]">{fmt(aggregates.actualOutflow)}</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Right: Chart */}
        <div className="lg:col-span-2">
          {cashflow && <CashflowChart entries={cashflow.entries} />}
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Colored status cards — compact */}
        <div className="space-y-3 md:col-span-1">
          <div className="rounded-xl bg-[var(--success)] p-4 text-white shadow-sm">
            <p className="text-[9px] font-bold uppercase tracking-widest opacity-80">Pagado</p>
            <p className="mt-1 text-xl font-extrabold tracking-tight">{fmt(metrics.balance, 0)}</p>
            <p className="mt-0.5 text-[9px] font-medium opacity-90">Caja disponible reconciliada</p>
          </div>
          <div className="rounded-xl bg-[var(--gold)] p-4 text-white shadow-sm">
            <p className="text-[9px] font-bold uppercase tracking-widest opacity-80">Por vencer</p>
            <p className="mt-1 text-xl font-extrabold tracking-tight">{fmt(metrics.AReceivable, 0)}</p>
            <p className="mt-0.5 text-[9px] font-medium opacity-90">
              {aging ? `${aging.buckets.reduce((sum, b) => sum + b.count, 0)} factura(s) por vencer` : "Facturas pendientes"}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--terracotta)] p-4 text-white shadow-sm">
            <p className="text-[9px] font-bold uppercase tracking-widest opacity-80">Vencido (Proyectado)</p>
            <p className="mt-1 text-xl font-extrabold tracking-tight">{fmt(metrics.APayable, 0)}</p>
            <p className="mt-0.5 text-[9px] font-medium opacity-90">Cargos futuros por pagar</p>
          </div>
        </div>

        {/* Morosidad */}
        <Card className="flex flex-col justify-between p-4 md:col-span-1">
          <div>
            <h3 className="mb-3 text-[10px] font-bold uppercase tracking-wider text-[var(--olive-light)]">
              Distribución de Morosidad
            </h3>
            {aging?.buckets ? (
              <div className="space-y-3">
                {aging.buckets.map((b) => {
                  const totalAR = metrics.AReceivable || 1;
                  const pct = (b.total / totalAR) * 100;
                  return (
                    <div key={b.range} className="space-y-0.5">
                      <div className="flex justify-between text-[10px] font-semibold">
                        <span className="text-[var(--olive-mid)]">
                          {b.range === "90+" ? "Más de 90" : `De ${b.range}`} días
                        </span>
                        <span className="text-[var(--olive)]">{fmt(b.total, 0)} · {pct.toFixed(0)}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-blue-500 transition-all duration-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[10px] text-[var(--olive-light)]">No hay datos de distribución.</p>
            )}
          </div>
          <div className="mt-3 flex justify-between border-t border-[var(--border)] pt-2 text-[9px] text-[var(--olive-light)]">
            <span>Cartera Total</span>
            <span className="font-bold text-[var(--olive)]">{fmt(metrics.AReceivable)}</span>
          </div>
        </Card>

        {/* Recordatorios */}
        <Card className="flex flex-col items-center justify-center p-4 text-center md:col-span-1">
          <span className="text-[9px] font-bold uppercase tracking-widest text-[var(--olive-light)]">
            Recordatorios
          </span>
          <p className="mt-1 text-4xl font-extrabold tracking-tight text-[var(--olive)]">12</p>
          <p className="mt-2 max-w-[180px] text-[10px] font-medium text-[var(--olive-mid)]">
            Recordatorios de pago enviados hoy a clientes con facturas por vencer
          </p>
          <div className="mt-3 flex w-full items-center justify-center gap-1 border-t border-[var(--border)] pt-2 text-[9px] font-semibold text-emerald-600">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
            Cobranza automatizada activa
          </div>
        </Card>
      </div>

      {/* Transactions */}
      <Card className="overflow-hidden">
        <div className="border-b border-[var(--border)] px-4 py-3">
          <h3 className="text-xs font-bold text-[var(--olive)]">Últimas Transacciones Reales</h3>
          <p className="text-[9px] text-[var(--olive-light)]">Movimientos bancarios más recientes</p>
        </div>
        <div className="divide-y divide-[var(--border)]">
          {lastTransactions.length === 0 ? (
            <div className="p-5 text-center text-[10px] text-[var(--olive-light)]">
              No hay movimientos bancarios registrados.
            </div>
          ) : (
            lastTransactions.map((t, idx) => {
              const isVenta = t.category === "VENTAS";
              return (
                <div key={idx} className="flex items-center justify-between px-4 py-2.5 transition-colors hover:bg-slate-50">
                  <div className="flex items-center gap-2.5">
                    <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${isVenta ? "bg-[var(--success-bg)] text-[var(--success)]" : "bg-[var(--terracotta-bg)] text-[var(--terracotta)]"}`}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        {isVenta ? (
                          <><line x1="12" y1="5" x2="12" y2="19" /><polyline points="19 12 12 19 5 12" /></>
                        ) : (
                          <><line x1="12" y1="19" x2="12" y2="5" /><polyline points="5 12 12 5 19 12" /></>
                        )}
                      </svg>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-[var(--olive)]">{t.category}</p>
                      <p className="text-[9px] text-[var(--olive-light)]">
                        {new Date(t.date + "T00:00:00").toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" })}
                      </p>
                    </div>
                  </div>
                  <p className={`text-[11px] font-bold ${isVenta ? "text-[var(--success)]" : "text-[var(--olive)]"}`}>
                    {isVenta ? "+" : "-"} {fmt(t.actual)}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </Card>
    </div>
  );
}
