"use client";

import { useEffect, useState } from "react";
import { Card, Button, AlertCard } from "@krece/ui";
import { useAuth } from "@/lib/auth-context";
import type { Session } from "@supabase/supabase-js";

const API_BASE = "http://localhost:9090";

async function apiFetch<T = unknown>(
  path: string,
  session: Session | null,
  opts?: RequestInit,
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
      ...opts?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

interface CredentialStatus {
  has_credentials: boolean;
  is_active: boolean;
  usuario_sol: string | null;
  last_synced_at: string | null;
}

export default function IntegracionesPage() {
  const { session, profile } = useAuth();

  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [solUser, setSolUser] = useState("");
  const [solPass, setSolPass] = useState("");
  const [sunatStatus, setSunatStatus] = useState<
    "LOADING" | "DISCONNECTED" | "CONNECTING" | "CONNECTED" | "ERROR"
  >("LOADING");
  const [credInfo, setCredInfo] = useState<CredentialStatus | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const [bankFile, setBankFile] = useState<File | null>(null);
  const [bankBanco, setBankBanco] = useState("BCP");
  const [bankStatus, setBankStatus] = useState<
    "IDLE" | "UPLOADING" | "SUCCESS" | "ERROR"
  >("IDLE");
  const [bankResult, setBankResult] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    if (!session) return;
    apiFetch<CredentialStatus>("/api/ingest/credentials", session)
      .then((data) => {
        setCredInfo(data);
        setSunatStatus(data.has_credentials && data.is_active ? "CONNECTED" : "DISCONNECTED");
      })
      .catch(() => setSunatStatus("DISCONNECTED"));
  }, [session]);

  const handleConnectSunat = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSunatStatus("CONNECTING");

    try {
      await apiFetch("/api/ingest/credentials", session, {
        method: "POST",
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          usuario_sol: solUser,
          clave_sol: solPass,
        }),
      });

      const status = await apiFetch<CredentialStatus>(
        "/api/ingest/credentials",
        session,
      );
      setCredInfo(status);
      setSunatStatus("CONNECTED");
      setClientSecret("");
      setSolPass("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error desconocido");
      setSunatStatus("ERROR");
    }
  };

  const handleDisconnectSunat = async () => {
    try {
      await apiFetch("/api/ingest/credentials", session, { method: "DELETE" });
      setCredInfo(null);
      setSunatStatus("DISCONNECTED");
      setClientId("");
      setClientSecret("");
      setSolUser("");
      setSolPass("");
    } catch {
      /* ignore */
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!session) return;
    setBankFile(file);
    setBankStatus("UPLOADING");
    setBankResult("");

    const form = new FormData();
    form.append("file", file);
    form.append("banco", bankBanco);

    try {
      const res = await fetch(`${API_BASE}/api/ingest/upload-bank-statement`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: form,
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setBankResult(`${data.movements_imported} movimientos importados`);
      setBankStatus("SUCCESS");
    } catch (err) {
      setBankResult(err instanceof Error ? err.message : "Error");
      setBankStatus("ERROR");
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };
  const onDragLeave = () => setIsDragOver(false);
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files?.[0]) handleFileUpload(e.dataTransfer.files[0]);
  };

  const inputCls =
    "w-full rounded-lg border border-[var(--muted)] bg-[var(--ivory)] px-3 py-2 text-sm text-[var(--olive)] focus:border-[var(--olive-mid)] focus:outline-none disabled:opacity-50";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[var(--olive)]">
          Conexiones & Integraciones
        </h1>
        <p className="text-sm text-[var(--olive-light)]">
          Administra la sincronización automática de facturas desde SUNAT y
          carga extractos bancarios.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* SUNAT Card */}
        <Card className="p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🏛️</span>
              <div>
                <h2 className="font-serif text-lg font-bold text-[var(--olive)]">
                  SUNAT (API SIRE)
                </h2>
                <p className="text-xs text-[var(--olive-light)]">
                  Sincronización de registros RVIE y RCE
                </p>
              </div>
            </div>

            {sunatStatus === "CONNECTED" && (
              <span className="inline-flex items-center rounded-full bg-[var(--lime)] px-2.5 py-0.5 text-xs font-bold text-[var(--olive)] shadow-sm">
                Conectado
              </span>
            )}
            {sunatStatus === "CONNECTING" && (
              <span className="inline-flex items-center rounded-full bg-[var(--gold-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--gold)]">
                Guardando...
              </span>
            )}
            {sunatStatus === "LOADING" && (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                Cargando...
              </span>
            )}
            {(sunatStatus === "DISCONNECTED" || sunatStatus === "ERROR") && (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                Desconectado
              </span>
            )}
          </div>

          {sunatStatus === "CONNECTED" && credInfo ? (
            <div className="space-y-4">
              <AlertCard
                variant="info"
                title="Credenciales Configuradas"
                description="Las credenciales SUNAT están activas. El agente puede sincronizar comprobantes."
                icon="✓"
                className="bg-emerald-50 text-emerald-800"
              />
              <div className="text-xs text-[var(--olive-mid)] space-y-1">
                {profile?.ruc && (
                  <p>
                    <strong>RUC:</strong> {profile.ruc}
                  </p>
                )}
                <p>
                  <strong>Usuario SOL:</strong>{" "}
                  {credInfo.usuario_sol ?? "Configurado"}
                </p>
                {credInfo.last_synced_at && (
                  <p>
                    <strong>Última sincronización:</strong>{" "}
                    {new Date(credInfo.last_synced_at).toLocaleString("es-PE")}
                  </p>
                )}
              </div>
              <Button
                variant="secondary"
                onClick={handleDisconnectSunat}
                className="w-full text-xs"
              >
                Desconectar Integración
              </Button>
            </div>
          ) : (
            <form onSubmit={handleConnectSunat} className="space-y-4">
              {profile?.ruc && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--olive-mid)]">
                    RUC de la Empresa
                  </label>
                  <input
                    type="text"
                    value={profile.ruc}
                    disabled
                    className={inputCls}
                  />
                </div>
              )}

              <div className="grid gap-4 grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--olive-mid)]">
                    Client ID (SUNAT API)
                  </label>
                  <input
                    type="text"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="UUID del portal SUNAT"
                    disabled={sunatStatus === "CONNECTING"}
                    className={inputCls}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--olive-mid)]">
                    Client Secret
                  </label>
                  <input
                    type="password"
                    value={clientSecret}
                    onChange={(e) => setClientSecret(e.target.value)}
                    placeholder="Secret del portal SUNAT"
                    disabled={sunatStatus === "CONNECTING"}
                    className={inputCls}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-4 grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--olive-mid)]">
                    Usuario SOL
                  </label>
                  <input
                    type="text"
                    value={solUser}
                    onChange={(e) => setSolUser(e.target.value)}
                    placeholder="Ej: ENSILTEN"
                    disabled={sunatStatus === "CONNECTING"}
                    className={inputCls}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--olive-mid)]">
                    Clave SOL
                  </label>
                  <input
                    type="password"
                    value={solPass}
                    onChange={(e) => setSolPass(e.target.value)}
                    disabled={sunatStatus === "CONNECTING"}
                    className={inputCls}
                    required
                  />
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <Button
                type="submit"
                variant="primary"
                disabled={sunatStatus === "CONNECTING" || sunatStatus === "LOADING"}
                className="w-full justify-center shadow-sm"
              >
                {sunatStatus === "CONNECTING" ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Guardando credenciales...
                  </span>
                ) : (
                  "Conectar a SUNAT"
                )}
              </Button>
            </form>
          )}
        </Card>

        {/* Bank statement upload card */}
        <Card className="p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🏦</span>
              <div>
                <h2 className="font-serif text-lg font-bold text-[var(--olive)]">
                  Carga de Estado de Cuenta
                </h2>
                <p className="text-xs text-[var(--olive-light)]">
                  Extractos bancarios en Excel o PDF
                </p>
              </div>
            </div>

            {bankStatus === "SUCCESS" && (
              <span className="inline-flex items-center rounded-full bg-[var(--lime)] px-2.5 py-0.5 text-xs font-bold text-[var(--olive)] shadow-sm">
                Procesado
              </span>
            )}
            {bankStatus === "UPLOADING" && (
              <span className="inline-flex items-center rounded-full bg-[var(--gold-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--gold)]">
                Procesando...
              </span>
            )}
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--olive-mid)]">
                Banco
              </label>
              <select
                value={bankBanco}
                onChange={(e) => setBankBanco(e.target.value)}
                className={inputCls}
              >
                <option value="BCP">BCP</option>
                <option value="BBVA">BBVA</option>
                <option value="Interbank">Interbank</option>
                <option value="Scotiabank">Scotiabank</option>
                <option value="BanBif">BanBif</option>
              </select>
            </div>

            <div
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                isDragOver
                  ? "border-[var(--olive)] bg-[var(--muted)]/20"
                  : "border-[var(--muted)] bg-[var(--ivory)] hover:bg-black/[0.01]"
              }`}
            >
              {bankStatus === "UPLOADING" ? (
                <div className="space-y-3">
                  <div className="h-8 w-8 mx-auto animate-spin rounded-full border-4 border-[var(--olive)] border-t-transparent" />
                  <p className="text-xs font-semibold text-[var(--olive)]">
                    Procesando extracto bancario...
                  </p>
                </div>
              ) : bankStatus === "SUCCESS" ? (
                <div className="space-y-2">
                  <span className="text-3xl text-emerald-600">📊</span>
                  <p className="text-xs font-bold text-[var(--olive)]">
                    Importación Exitosa
                  </p>
                  <p className="text-[10px] text-[var(--olive-light)]">
                    Archivo: <strong>{bankFile?.name}</strong>
                  </p>
                  <p className="text-[10px] text-emerald-600 font-semibold">
                    {bankResult}
                  </p>
                  <button
                    onClick={() => {
                      setBankStatus("IDLE");
                      setBankFile(null);
                      setBankResult("");
                    }}
                    className="mt-3 text-[10px] underline text-[var(--olive-light)] hover:text-[var(--olive)]"
                  >
                    Cargar otro archivo
                  </button>
                </div>
              ) : bankStatus === "ERROR" ? (
                <div className="space-y-2">
                  <span className="text-3xl">⚠️</span>
                  <p className="text-xs font-bold text-red-600">
                    Error al procesar
                  </p>
                  <p className="text-[10px] text-red-500">{bankResult}</p>
                  <button
                    onClick={() => {
                      setBankStatus("IDLE");
                      setBankFile(null);
                      setBankResult("");
                    }}
                    className="mt-3 text-[10px] underline text-[var(--olive-light)] hover:text-[var(--olive)]"
                  >
                    Intentar de nuevo
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <span className="text-3xl text-[var(--olive-light)]">📁</span>
                  <p className="text-xs font-bold text-[var(--olive)]">
                    Arrastra tu extracto bancario aquí
                  </p>
                  <p className="text-[10px] text-[var(--olive-light)]">
                    Soporta Excel (.xlsx, .xls) y PDF
                  </p>
                  <div className="pt-2">
                    <label className="rounded-lg bg-[var(--olive)] hover:bg-[var(--olive-mid)] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer shadow-sm">
                      Buscar Archivo
                      <input
                        type="file"
                        accept=".xlsx,.xls,.pdf"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.[0])
                            handleFileUpload(e.target.files[0]);
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Divider */}
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-[var(--muted)]" />
              <span className="text-xs text-[var(--olive-light)]">o</span>
              <div className="h-px flex-1 bg-[var(--muted)]" />
            </div>

            {/* Conecta tu banco */}
            <div className="rounded-xl border border-[var(--muted)] bg-[var(--ivory)] p-4 space-y-4">
              <div>
                <p className="text-sm font-semibold text-[var(--olive)]">Conecta tu banco</p>
                <p className="text-xs text-[var(--olive-light)]">Sincronización automática vía API bancaria (Belvo / Prometeo)</p>
              </div>

              {/* Bank pills */}
              <div className="flex flex-wrap gap-2">
                {["BCP", "BBVA", "Interbank", "Scotiabank", "BanBif"].map((b) => (
                  <span
                    key={b}
                    className="rounded-lg border border-[var(--muted)] bg-white px-3 py-1 text-xs font-semibold text-[var(--olive-mid)]"
                  >
                    {b}
                  </span>
                ))}
              </div>

              {/* Form fields */}
              <div className="space-y-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--olive-mid)]">Secret ID</label>
                  <input
                    type="text"
                    placeholder="Ingresa tu Secret ID"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--olive-mid)]">Secret Password</label>
                  <input
                    type="password"
                    placeholder="Ingresa tu Secret Password"
                    className={inputCls}
                  />
                </div>
              </div>

              <Button variant="primary" className="w-full justify-center">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
                Conectar
              </Button>
            </div>

          </div>
        </Card>
      </div>
    </div>
  );
}
