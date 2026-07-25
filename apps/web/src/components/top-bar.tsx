"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth-context";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function TopBar({ onMenuClick }: { onMenuClick?: () => void }) {
  const { profile } = useAuth();
  const empresa = profile?.razonSocial ?? "Cargando...";
  const abrev = profile ? initials(empresa) : "...";

  return (
    <div
      id="onboarding-topbar"
      className="flex shrink-0 items-center border-b border-[var(--border)] bg-[var(--ivory)]"
      style={{ height: 64, padding: "0 16px", gap: 12 }}
    >
      {/* Hamburger — mobile only */}
      <button
        type="button"
        onClick={onMenuClick}
        className="flex items-center justify-center rounded-lg text-[var(--olive)] transition-colors hover:bg-[var(--muted)]/40 md:hidden"
        style={{ width: 40, height: 40 }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 12h18M3 6h18M3 18h18" />
        </svg>
      </button>

      {/* Tenant switcher */}
      <button
        type="button"
        className="flex items-center border border-[#E4E8DD] bg-white max-md:hidden"
        style={{ gap: 10, borderRadius: 12, padding: "8px 12px" }}
      >
        <div
          className="flex shrink-0 items-center justify-center bg-[var(--olive)] text-[var(--lime)]"
          style={{ width: 24, height: 24, borderRadius: 7, fontSize: 11, fontWeight: 700 }}
        >
          {abrev}
        </div>
        <span
          className="truncate text-[var(--olive)]"
          style={{ fontSize: 13.5, fontWeight: 600, maxWidth: 200 }}
        >
          {empresa}
        </span>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--olive-light)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {/* Search bar — hidden on mobile */}
      <div className="hidden flex-1 md:block">
        <input
          type="text"
          placeholder="Buscar comprobante, cliente, RUC..."
          className="w-full max-w-md border border-[var(--border)] bg-white text-[var(--olive)] placeholder:text-[var(--olive-light)] focus:border-[var(--olive-mid)] focus:outline-none"
          style={{ borderRadius: 12, padding: "8px 14px", fontSize: 13.5 }}
          readOnly
        />
      </div>

      {/* Spacer for mobile */}
      <div className="flex-1 md:hidden" />

      {/* Ask Crece button */}
      <Link
        id="onboarding-ask-krece"
        href="/asistente"
        className="inline-flex shrink-0 items-center bg-[var(--olive)] text-[var(--ivory)] transition-opacity hover:opacity-90"
        style={{ gap: 8, borderRadius: 12, padding: "8px 16px", fontSize: 13.5, fontWeight: 600 }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-9 8.4L3 21l1.1-4.5A8.38 8.38 0 1 1 21 11.5Z" />
        </svg>
        <span className="hidden sm:inline">Preguntar a Crece</span>
      </Link>
    </div>
  );
}
