"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabase } from "./supabase";

interface TenantProfile {
  tenantId: string;
  razonSocial: string;
  role: string;
  ruc: string;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: TenantProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  profile: null,
  loading: true,
  signOut: async () => {},
});

async function fetchProfile(userId: string): Promise<TenantProfile | null> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from("profiles")
    .select("tenant_id, role, tenants(razon_social, ruc)")
    .eq("id", userId)
    .maybeSingle();  // returns null (no error) when 0 rows instead of PGRST116

  if (error) { console.error("[fetchProfile] error:", error); return null; }
  if (!data) { console.warn("[fetchProfile] no profile row for userId:", userId, "— user needs setup"); return null; }

  const tenant = data.tenants as { razon_social: string; ruc: string } | null;
  return {
    tenantId: data.tenant_id,
    role: data.role ?? "viewer",
    razonSocial: tenant?.razon_social ?? "",
    ruc: tenant?.ruc ?? "",
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<TenantProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const sb = getSupabase();
    let resolved = false;

    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        setLoading(false);
      }
    }, 5000);

    sb.auth.getSession().then(async ({ data: { session: s } }) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timeout);
      setSession(s);
      setUser(s?.user ?? null);
      try {
        if (s?.user) {
          const p = await fetchProfile(s.user.id);
          setProfile(p);
        }
      } catch {
        setProfile(null);
      } finally {
        setLoading(false);
      }
    }).catch(() => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timeout);
      setLoading(false);
    });

    const { data: { subscription } } = sb.auth.onAuthStateChange(async (_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      try {
        if (s?.user) {
          const p = await fetchProfile(s.user.id);
          setProfile(p);
        } else {
          setProfile(null);
        }
      } catch {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => { subscription.unsubscribe(); };
  }, []);

  const signOut = async () => {
    // Drop the offline mirror BEFORE clearing state, while the tenant is still
    // known. Crece is multi-tenant and shared devices are common in a PYME:
    // leaving one company's comprobantes in IndexedDB for the next person to
    // sign in would be a cross-tenant leak. Dynamically imported so `idb` only
    // loads when someone actually signs out.
    const leavingTenantId = profile?.tenantId;
    try {
      const { wipeAllTenantDBs } = await import("./offline");
      await wipeAllTenantDBs();
    } catch (e) {
      console.error("[signOut] no se pudo borrar el cache offline", e, {
        leavingTenantId,
      });
    }

    const sb = getSupabase();
    await sb.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, session, profile, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
