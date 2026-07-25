"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sidebar } from "@crece/ui";
import { useAuth } from "@/lib/auth-context";

type NavItem = {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: string;
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const I = { w: 19, h: 19, vb: "0 0 24 24", sw: "1.8" };

const icons = {
  inicio: (
    <svg width={I.w} height={I.h} viewBox={I.vb} fill="none" stroke="currentColor" strokeWidth={I.sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20h14V9.5" />
    </svg>
  ),
  asistente: (
    <svg width={I.w} height={I.h} viewBox={I.vb} fill="none" stroke="currentColor" strokeWidth={I.sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 11.5a8.38 8.38 0 0 1-9 8.4L3 21l1.1-4.5A8.38 8.38 0 1 1 21 11.5Z" />
    </svg>
  ),
  captura: (
    <svg width={I.w} height={I.h} viewBox={I.vb} fill="none" stroke="currentColor" strokeWidth={I.sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7V5a2 2 0 0 1 2-2h2" />
      <path d="M16 3h2a2 2 0 0 1 2 2v2" />
      <path d="M20 17v2a2 2 0 0 1-2 2h-2" />
      <path d="M8 21H6a2 2 0 0 1-2-2v-2" />
      <path d="M4 12h16" />
    </svg>
  ),
  comprobantes: (
    <svg width={I.w} height={I.h} viewBox={I.vb} fill="none" stroke="currentColor" strokeWidth={I.sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2h9l4 4v16H6z" />
      <path d="M14 2v5h5" />
      <path d="M9 13h6M9 17h6" />
    </svg>
  ),
  aprobaciones: (
    <svg width={I.w} height={I.h} viewBox={I.vb} fill="none" stroke="currentColor" strokeWidth={I.sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
      <path d="m9 14 2 2 4-4" />
    </svg>
  ),
  conciliacion: (
    <svg width={I.w} height={I.h} viewBox={I.vb} fill="none" stroke="currentColor" strokeWidth={I.sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h11" />
      <path d="m13 4 3 3-3 3" />
      <path d="M20 17H9" />
      <path d="m11 14-3 3 3 3" />
    </svg>
  ),
  cobranzas: (
    <svg width={I.w} height={I.h} viewBox={I.vb} fill="none" stroke="currentColor" strokeWidth={I.sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  ),
  flujoCaja: (
    <svg width={I.w} height={I.h} viewBox={I.vb} fill="none" stroke="currentColor" strokeWidth={I.sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 17l5-5 4 3 7-8" />
      <path d="M16 4h4v4" />
    </svg>
  ),
  reportes: (
    <svg width={I.w} height={I.h} viewBox={I.vb} fill="none" stroke="currentColor" strokeWidth={I.sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20V9M10 20V4M16 20v-7M22 20H2" />
    </svg>
  ),
  integraciones: (
    <svg width={I.w} height={I.h} viewBox={I.vb} fill="none" stroke="currentColor" strokeWidth={I.sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 4 7 7l3 3" />
      <path d="M7 7h7a4 4 0 0 1 0 8h-1" />
      <path d="m14 20 3-3-3-3" />
      <path d="M17 17h-7" />
    </svg>
  ),
  configuracion: (
    <svg width={I.w} height={I.h} viewBox={I.vb} fill="none" stroke="currentColor" strokeWidth={I.sw} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  ),
  aprendizaje: (
    <svg width={I.w} height={I.h} viewBox={I.vb} fill="none" stroke="currentColor" strokeWidth={I.sw} strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  ),
  logout: (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
};

const navGroups: NavGroup[] = [
  {
    title: "PRINCIPAL",
    items: [
      { label: "Inicio", href: "/inicio", icon: icons.inicio },
      { label: "Asistente", href: "/asistente", icon: icons.asistente },
    ],
  },
  {
    title: "DOCUMENTOS",
    items: [
      { label: "Captura", href: "/captura", icon: icons.captura },
      { label: "Comprobantes", href: "/comprobantes", icon: icons.comprobantes },
      { label: "Aprobaciones", href: "/aprobaciones", icon: icons.aprobaciones, badge: "4" },
    ],
  },
  {
    title: "FINANZAS",
    items: [
      { label: "Conciliación", href: "/conciliacion", icon: icons.conciliacion },
      { label: "Cobranzas", href: "/cobranzas", icon: icons.cobranzas },
      { label: "Flujo de caja", href: "/flujo-de-caja", icon: icons.flujoCaja },
    ],
  },
  {
    title: "ANÁLISIS",
    items: [
      { label: "Reportes", href: "/reportes", icon: icons.reportes },
    ],
  },
  {
    title: "APRENDIZAJE",
    items: [
      { label: "Aprendizaje", href: "/aprendizaje", icon: icons.aprendizaje },
    ],
  },
  {
    title: "SISTEMA",
    items: [
      { label: "Integraciones", href: "/integraciones", icon: icons.integraciones },
      { label: "Configuración", href: "/configuracion", icon: icons.configuracion },
    ],
  },
];

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrador",
  viewer: "Lector",
  contador: "Contador",
  gerente: "Gerente",
};

export function AppSidebar({ onNavigate, onStartTour }: { onNavigate?: () => void; onStartTour?: () => void }) {
  const pathname = usePathname();
  const { user, profile, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpen]);

  const displayName = user?.user_metadata?.full_name
    ?? user?.email?.split("@")[0]
    ?? "Usuario";
  const roleLabel = ROLE_LABELS[profile?.role ?? ""] ?? profile?.role ?? "";

  const handleSignOut = () => {
    setMenuOpen(false);
    document.cookie.split(";").forEach((c) => {
      const name = c.split("=")[0].trim();
      if (name.startsWith("sb-")) {
        document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
      }
    });
    signOut().catch(() => {});
    window.location.href = "/login";
  };

  const logo = (
    <Link href="/inicio" className="flex items-center" style={{ gap: 10 }} onClick={onNavigate}>
      <svg width="32" height="32" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
        <rect width="48" height="48" rx="16" fill="#1DA85A"/>
        <rect x="9" y="11" width="30" height="6" rx="3" fill="white"/>
        <rect x="21" y="17" width="6" height="20" rx="3" fill="white"/>
        <path d="M37 8 L38.5 12 L42 13.5 L38.5 15 L37 19 L35.5 15 L32 13.5 L35.5 12 Z" fill="#FF5733"/>
        <path d="M40 20 L40.8 22 L43 22.8 L40.8 23.6 L40 25.6 L39.2 23.6 L37 22.8 L39.2 22 Z" fill="#FF5733" opacity="0.6"/>
      </svg>
      <span style={{ fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: 800, fontSize: 20, color: '#1DA85A', letterSpacing: '-0.03em' }}>
        Tesor<span style={{ color: '#FF5733' }}>ito</span>
      </span>
    </Link>
  );

  const nav = (
    <div className="flex flex-col" style={{ gap: 2 }}>
      {navGroups.map((group, gi) => (
        <div key={group.title}>
          <p
            className="uppercase font-bold text-[var(--nav-label)]"
            style={{
              fontSize: 10,
              letterSpacing: "0.08em",
              padding: gi === 0 ? "2px 12px 4px" : "12px 12px 4px",
            }}
          >
            {group.title}
          </p>
          <div className="flex flex-col" style={{ gap: 2 }}>
            {group.items.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  id={`onboarding-nav-${item.href.slice(1)}`}
                  href={item.href}
                  onClick={onNavigate}
                  className={`flex items-center transition-colors ${
                    isActive
                      ? "bg-[var(--olive)] text-[var(--ivory)]"
                      : "text-[var(--olive-mid)] hover:bg-[var(--muted)]/40 hover:text-[var(--olive)]"
                  }`}
                  style={{
                    gap: 12,
                    padding: "9px 12px",
                    borderRadius: 12,
                    fontSize: 14,
                    fontWeight: 500,
                  }}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className="flex-1">{item.label}</span>
                  {item.badge && (
                    <span
                      className="flex items-center justify-center bg-[var(--lime)] text-[var(--olive)]"
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        borderRadius: 999,
                        minWidth: 20,
                        height: 20,
                        padding: "0 6px",
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  const footer = (
    <div className="relative" ref={menuRef}>
      {menuOpen && (
        <div className="absolute bottom-full left-0 right-0 mb-2 overflow-hidden rounded-xl border border-[var(--border)] bg-white shadow-lg">
          <div style={{ padding: "12px 14px" }}>
            <p className="truncate text-[var(--olive)]" style={{ fontSize: 13.5, fontWeight: 600 }}>
              {displayName}
            </p>
            <p className="truncate text-[var(--olive-light)]" style={{ fontSize: 12 }}>
              {user?.email}
            </p>
            {profile?.razonSocial && (
              <p className="mt-1 truncate text-[var(--olive-light)]" style={{ fontSize: 11 }}>
                {profile.razonSocial} · RUC {profile.ruc}
              </p>
            )}
          </div>

          <div className="border-t border-[var(--border)]" />

          <Link
            href="/configuracion"
            onClick={() => { setMenuOpen(false); onNavigate?.(); }}
            className="flex items-center transition-colors hover:bg-[var(--ivory)] hover:text-[var(--olive)]"
            style={{ gap: 10, padding: "10px 14px", fontSize: 13.5, color: "var(--olive-mid)" }}
          >
            <span className="shrink-0">{icons.configuracion}</span>
            Configuración
          </Link>

          <div className="border-t border-[var(--border)]" />

          <button
            type="button"
            onClick={() => { setMenuOpen(false); onStartTour?.(); }}
            className="flex w-full items-center transition-colors hover:bg-[var(--ivory)] hover:text-[var(--olive)]"
            style={{ gap: 10, padding: "10px 14px", fontSize: 13.5, color: "var(--olive-mid)" }}
          >
            <span className="shrink-0">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </span>
            Repetir recorrido
          </button>

          <div className="border-t border-[var(--border)]" />

          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center text-[var(--terracotta)] transition-colors hover:bg-[var(--terracotta-bg)]"
            style={{ gap: 10, padding: "10px 14px", fontSize: 13.5 }}
          >
            <span className="shrink-0">{icons.logout}</span>
            Cerrar sesión
          </button>
        </div>
      )}

      <button
        type="button"
        id="onboarding-user-menu"
        onClick={() => setMenuOpen(!menuOpen)}
        className="flex w-full items-center transition-opacity hover:opacity-80"
        style={{ gap: 10 }}
      >
        <div
          className="flex shrink-0 items-center justify-center rounded-full bg-[var(--muted)] text-[var(--olive)]"
          style={{ width: 36, height: 36, fontSize: 14, fontWeight: 600 }}
        >
          {initials(displayName)}
        </div>
        <div className="flex min-w-0 flex-1 flex-col text-left">
          <span className="truncate text-[var(--olive)]" style={{ fontSize: 13.5, fontWeight: 600 }}>
            {displayName}
          </span>
          <span className="text-[var(--olive-light)]" style={{ fontSize: 11.5 }}>
            {roleLabel}
          </span>
        </div>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--olive-light)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 transition-transform ${menuOpen ? "rotate-180" : ""}`}
        >
          <path d="m18 15-6-6-6 6" />
        </svg>
      </button>
    </div>
  );

  return <Sidebar logo={logo} nav={nav} footer={footer} />;
}
