"use client";

import { useEffect, useState } from "react";
import { Card, Button, AlertCard } from "@crece/ui";
import { useAuth } from "@/lib/auth-context";
import { getSupabase } from "@/lib/supabase";
import { OnDeviceModelManager } from "@/components/ondevice-model-manager";
import { OfflineDataManager } from "@/components/offline-data-manager";
import {
  COMPONENT_CATALOG,
  DEFAULT_FLAGS,
  canEditFlags,
  readFeatureFlags,
  writeFeatureFlags,
  type ComponentKey,
  type ComponentMeta,
  type FeatureFlags,
  type FlagValue,
} from "@/lib/feature-flags";

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrador",
  viewer: "Lector",
  contador: "Contador",
  gerente: "Gerente",
};

function AccountSection() {
  const { user, profile } = useAuth();
  const [fullName, setFullName] = useState(
    user?.user_metadata?.full_name ?? "",
  );
  const [savingName, setSavingName] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const roleLabel =
    ROLE_LABELS[profile?.role ?? ""] ?? profile?.role ?? "Sin rol";

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingName(true);
    setNameError(null);
    setNameSaved(false);

    try {
      const sb = getSupabase();
      const { error } = await sb.auth.updateUser({
        data: { full_name: fullName.trim() },
      });
      if (error) throw error;
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 3000);
    } catch (err: unknown) {
      setNameError(
        err instanceof Error ? err.message : "Error al actualizar nombre",
      );
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);

    if (newPassword.length < 6) {
      setPasswordError("La contraseña debe tener al menos 6 caracteres");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Las contraseñas no coinciden");
      return;
    }

    setSavingPassword(true);
    try {
      const sb = getSupabase();
      const { error } = await sb.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setPasswordSaved(true);
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPasswordSaved(false), 3000);
    } catch (err: unknown) {
      setPasswordError(
        err instanceof Error ? err.message : "Error al cambiar contraseña",
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-[var(--muted)] bg-[var(--ivory)] px-3 py-2 text-sm text-[var(--olive)] focus:border-[var(--olive-mid)] focus:outline-none";
  const readOnlyClass =
    "w-full rounded-lg border border-[var(--muted)] bg-[var(--muted)]/30 px-3 py-2 text-sm text-[var(--olive-mid)]";

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Profile Info */}
      <Card className="space-y-4 p-6">
        <h2 className="font-serif text-lg font-bold text-[var(--olive)]">
          Información Personal
        </h2>
        <p className="text-xs leading-relaxed text-[var(--olive-light)]">
          Tu perfil y datos de la empresa asociada a tu cuenta.
        </p>

        <form onSubmit={handleSaveName} className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--olive-mid)]">
              Nombre completo
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--olive-mid)]">
              Correo electrónico
            </label>
            <input
              type="email"
              value={user?.email ?? ""}
              readOnly
              className={readOnlyClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--olive-mid)]">
                Rol
              </label>
              <input
                type="text"
                value={roleLabel}
                readOnly
                className={readOnlyClass}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--olive-mid)]">
                RUC
              </label>
              <input
                type="text"
                value={profile?.ruc ?? ""}
                readOnly
                className={readOnlyClass}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--olive-mid)]">
              Empresa
            </label>
            <input
              type="text"
              value={profile?.razonSocial ?? ""}
              readOnly
              className={readOnlyClass}
            />
          </div>

          {nameError && (
            <p className="rounded-lg bg-[var(--terracotta-bg)] p-2 text-xs text-[var(--terracotta)]">
              {nameError}
            </p>
          )}
          {nameSaved && (
            <p className="rounded-lg bg-[var(--success-bg)] p-2 text-xs text-[var(--success)]">
              Nombre actualizado correctamente
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            disabled={
              savingName ||
              fullName.trim() === (user?.user_metadata?.full_name ?? "")
            }
            className="w-full shadow-sm hover:shadow"
          >
            {savingName ? "Guardando..." : "Guardar nombre"}
          </Button>
        </form>
      </Card>

      {/* Change Password */}
      <Card className="space-y-4 p-6">
        <h2 className="font-serif text-lg font-bold text-[var(--olive)]">
          Cambiar Contraseña
        </h2>
        <p className="text-xs leading-relaxed text-[var(--olive-light)]">
          Actualiza la contraseña de acceso a tu cuenta. Se requiere un mínimo
          de 6 caracteres.
        </p>

        <form onSubmit={handleChangePassword} className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--olive-mid)]">
              Nueva contraseña
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className={inputClass}
              minLength={6}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--olive-mid)]">
              Confirmar contraseña
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repetir contraseña"
              className={inputClass}
              minLength={6}
              required
            />
          </div>

          {passwordError && (
            <p className="rounded-lg bg-[var(--terracotta-bg)] p-2 text-xs text-[var(--terracotta)]">
              {passwordError}
            </p>
          )}
          {passwordSaved && (
            <p className="rounded-lg bg-[var(--success-bg)] p-2 text-xs text-[var(--success)]">
              Contraseña actualizada correctamente
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            disabled={savingPassword || !newPassword || !confirmPassword}
            className="w-full shadow-sm hover:shadow"
          >
            {savingPassword ? "Actualizando..." : "Cambiar contraseña"}
          </Button>
        </form>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// AI model feature flags (grilling 2026-07-25)
// ---------------------------------------------------------------------------

interface SegOption {
  value: FlagValue;
  label: string;
  disabled?: boolean;
  title?: string;
}

function Segmented({
  options,
  value,
  disabled,
  onChange,
}: {
  options: SegOption[];
  value: FlagValue;
  disabled?: boolean;
  onChange: (v: FlagValue) => void;
}) {
  return (
    <div className="inline-flex shrink-0 rounded-lg border border-[var(--muted)] bg-[var(--ivory)] p-0.5">
      {options.map((opt) => {
        const active = opt.value === value;
        const isDisabled = disabled || opt.disabled;
        const cls = [
          "rounded-md px-3 py-1.5 text-xs font-semibold transition",
          active
            ? "bg-[var(--olive)] text-[var(--ivory)] shadow-sm"
            : "text-[var(--olive-mid)] hover:text-[var(--olive)]",
          isDisabled ? "cursor-not-allowed opacity-40 hover:text-[var(--olive-mid)]" : "",
        ].join(" ");
        return (
          <button
            key={opt.value}
            type="button"
            title={opt.title}
            disabled={isDisabled}
            onClick={() => !isDisabled && onChange(opt.value)}
            className={cls}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function optionsFor(meta: ComponentMeta): SegOption[] {
  if (meta.kind === "ocr") {
    return [
      { value: "gemma", label: "Gemma-4-grande" },
      { value: "openai", label: "OpenAI visión" },
    ];
  }
  if (meta.kind === "server-only") {
    return [
      { value: "auto", label: "On-device", disabled: true, title: meta.note },
      { value: "grande", label: "Servidor" },
    ];
  }
  return [
    { value: "auto", label: "Auto on-device" },
    { value: "grande", label: "Grande (servidor)" },
  ];
}

function ModelFlagsSection() {
  const { user, profile } = useAuth();
  const tenantId = profile?.tenantId ?? null;
  const editable = canEditFlags(profile?.role);

  const [flags, setFlags] = useState<FeatureFlags>(DEFAULT_FLAGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!tenantId) {
      setLoading(false);
      return;
    }
    readFeatureFlags(tenantId).then((f) => {
      if (active) {
        setFlags(f);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [tenantId]);

  const setComponentFlag = (key: ComponentKey, value: FlagValue) => {
    setFlags((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSave = async () => {
    if (!tenantId || !user) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await writeFeatureFlags(tenantId, flags, user.id);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al guardar los ajustes");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="space-y-4 p-6">
      <div>
        <h2 className="font-serif text-lg font-bold text-[var(--olive)]">
          Modelos de IA por componente
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[var(--olive-light)]">
          Elige, por componente, entre correr <strong>on-device</strong> (Gemma
          E2B/E4B en el navegador) o en el <strong>servidor</strong> (Gemma-4
          grande). El nivel E2B/E4B lo elige el dispositivo automáticamente
          (E2B en móvil, E4B en desktop). Sin conexión, las consultas de solo
          lectura responden localmente con datos en cache.
        </p>
      </div>

      {!editable && (
        <p className="rounded-lg bg-[var(--muted)]/30 p-2 text-xs text-[var(--olive-mid)]">
          Solo administradores y gerentes pueden modificar estos ajustes.
        </p>
      )}

      {loading ? (
        <p className="py-4 text-sm text-[var(--olive-light)]">Cargando ajustes…</p>
      ) : (
        <div className="divide-y divide-[var(--muted)]/50">
          {COMPONENT_CATALOG.map((meta) => (
            <div
              key={meta.key}
              className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:justify-between"
            >
              <div className="pr-4">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[var(--olive)]">
                    {meta.label}
                  </span>
                  {!meta.onDeviceCapable && (
                    <span
                      title={meta.note}
                      className="cursor-help rounded-full bg-[var(--muted)]/40 px-2 py-0.5 text-[10px] font-semibold text-[var(--olive-mid)]"
                    >
                      solo servidor
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--olive-light)]">
                  {meta.description}
                </p>
              </div>
              <Segmented
                options={optionsFor(meta)}
                value={flags[meta.key]}
                disabled={!editable}
                onChange={(v) => setComponentFlag(meta.key, v)}
              />
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-[var(--terracotta-bg)] p-2 text-xs text-[var(--terracotta)]">
          {error}
        </p>
      )}
      {saved && (
        <p className="rounded-lg bg-[var(--success-bg)] p-2 text-xs text-[var(--success)]">
          Ajustes de modelos guardados correctamente
        </p>
      )}

      {editable && (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="primary"
            disabled={saving || loading || !tenantId}
            onClick={handleSave}
            className="shadow-sm hover:shadow"
          >
            {saving ? "Guardando…" : "Guardar modelos"}
          </Button>
        </div>
      )}
    </Card>
  );
}

export default function ConfiguracionPage() {
  const [uit, setUit] = useState("5350");
  const [itfTolerance, setItfTolerance] = useState("0.50");
  const [montoTolerancia, setMontoTolerancia] = useState("1.00");

  const [rucWeight, setRucWeight] = useState("40");
  const [montoWeight, setMontoWeight] = useState("40");
  const [fechaWeight, setFechaWeight] = useState("20");

  const [saved, setSaved] = useState(false);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
    }, 3000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[var(--olive)]">
          Configuración
        </h1>
        <p className="text-sm text-[var(--olive-light)]">
          Administra tu cuenta y ajusta los parámetros del sistema.
        </p>
      </div>

      {/* Account Section */}
      <div>
        <h2
          className="mb-4 font-bold uppercase text-[var(--nav-label)]"
          style={{ fontSize: 11, letterSpacing: "0.08em" }}
        >
          MI CUENTA
        </h2>
        <AccountSection />
      </div>

      {/* System Settings */}
      <div>
        <h2
          className="mb-4 font-bold uppercase text-[var(--nav-label)]"
          style={{ fontSize: 11, letterSpacing: "0.08em" }}
        >
          SISTEMA
        </h2>

        {saved && (
          <AlertCard
            variant="info"
            title="Parámetros guardados con éxito"
            description="Los ajustes han sido actualizados localmente y se aplicarán al motor contable de inmediato."
            icon="✓"
            className="mb-4 bg-emerald-50 text-emerald-800"
          />
        )}

        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="space-y-4 p-6">
              <h2 className="font-serif text-lg font-bold text-[var(--olive)]">
                Parámetros Contables (Perú)
              </h2>
              <p className="text-xs leading-relaxed text-[var(--olive-light)]">
                Configura los valores impositivos y límites monetarios oficiales
                del año fiscal actual.
              </p>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="flex justify-between text-xs font-semibold text-[var(--olive-mid)]">
                    <span>Valor de la UIT Vigente (2026)</span>
                    <span className="text-[10px] font-normal text-[var(--olive-light)]">
                      S/
                    </span>
                  </label>
                  <input
                    type="number"
                    value={uit}
                    onChange={(e) => setUit(e.target.value)}
                    className="w-full rounded-lg border border-[var(--muted)] bg-[var(--ivory)] px-3 py-2 text-sm text-[var(--olive)] focus:border-[var(--olive-mid)] focus:outline-none"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="flex justify-between text-xs font-semibold text-[var(--olive-mid)]">
                    <span>Tolerancia por ITF</span>
                    <span className="text-[10px] font-normal text-[var(--olive-light)]">
                      S/
                    </span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={itfTolerance}
                    onChange={(e) => setItfTolerance(e.target.value)}
                    className="w-full rounded-lg border border-[var(--muted)] bg-[var(--ivory)] px-3 py-2 text-sm text-[var(--olive)] focus:border-[var(--olive-mid)] focus:outline-none"
                    required
                  />
                  <p className="text-[10px] leading-relaxed text-[var(--olive-light)]">
                    Redondeo máximo permitido para diferencias causadas por el
                    cobro del Impuesto a las Transacciones Financieras.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="flex justify-between text-xs font-semibold text-[var(--olive-mid)]">
                    <span>Tolerancia de Margen de Conciliación</span>
                    <span className="text-[10px] font-normal text-[var(--olive-light)]">
                      S/
                    </span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={montoTolerancia}
                    onChange={(e) => setMontoTolerancia(e.target.value)}
                    className="w-full rounded-lg border border-[var(--muted)] bg-[var(--ivory)] px-3 py-2 text-sm text-[var(--olive)] focus:border-[var(--olive-mid)] focus:outline-none"
                    required
                  />
                </div>
              </div>
            </Card>

            <Card className="space-y-4 p-6">
              <h2 className="font-serif text-lg font-bold text-[var(--olive)]">
                Pesos del Motor de Conciliación
              </h2>
              <p className="text-xs leading-relaxed text-[var(--olive-light)]">
                Define la ponderación de relevancia para el algoritmo al generar
                sugerencias automáticas de emparejamiento. La suma debe dar 100%.
              </p>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="flex justify-between text-xs font-semibold text-[var(--olive-mid)]">
                    <span>Relevancia del RUC</span>
                    <span>{rucWeight}%</span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={rucWeight}
                    onChange={(e) => setRucWeight(e.target.value)}
                    className="h-1 w-full cursor-pointer appearance-none rounded-lg bg-[var(--muted)] accent-[var(--olive)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="flex justify-between text-xs font-semibold text-[var(--olive-mid)]">
                    <span>Relevancia del Monto</span>
                    <span>{montoWeight}%</span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={montoWeight}
                    onChange={(e) => setMontoWeight(e.target.value)}
                    className="h-1 w-full cursor-pointer appearance-none rounded-lg bg-[var(--muted)] accent-[var(--olive)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="flex justify-between text-xs font-semibold text-[var(--olive-mid)]">
                    <span>Relevancia de la Fecha</span>
                    <span>{fechaWeight}%</span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={fechaWeight}
                    onChange={(e) => setFechaWeight(e.target.value)}
                    className="h-1 w-full cursor-pointer appearance-none rounded-lg bg-[var(--muted)] accent-[var(--olive)]"
                  />
                </div>

                <div className="flex justify-between rounded-lg bg-[var(--ivory)] p-3 text-[10px] font-semibold text-[var(--olive-light)]">
                  <span>Suma total de relevancia:</span>
                  <span
                    className={
                      Number(rucWeight) + Number(montoWeight) + Number(fechaWeight) === 100
                        ? "text-emerald-600"
                        : "text-[var(--terracotta)]"
                    }
                  >
                    {Number(rucWeight) + Number(montoWeight) + Number(fechaWeight)}%
                  </span>
                </div>
              </div>
            </Card>
          </div>

          <div className="flex justify-end gap-3">
            <Button
              type="submit"
              variant="primary"
              disabled={
                Number(rucWeight) + Number(montoWeight) + Number(fechaWeight) !== 100
              }
              className="shadow-sm hover:shadow"
            >
              Guardar Cambios
            </Button>
          </div>
        </form>
      </div>

      {/* AI Models / Feature Flags Section */}
      <div>
        <h2
          className="mb-4 font-bold uppercase text-[var(--nav-label)]"
          style={{ fontSize: 11, letterSpacing: "0.08em" }}
        >
          MODELOS DE IA
        </h2>
        <ModelFlagsSection />
        <OnDeviceModelManager />
        <OfflineDataManager />
      </div>
    </div>
  );
}
