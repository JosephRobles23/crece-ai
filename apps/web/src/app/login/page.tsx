"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@krece/ui";
import { getSupabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth-context";

type Mode = "login" | "signup";

export default function LoginPage() {
  const router = useRouter();
  const { session, loading: authLoading } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showDemos, setShowDemos] = useState(false);

  useEffect(() => {
    if (session) {
      router.replace("/inicio");
    }
  }, [session, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const sb = getSupabase();

      if (mode === "signup") {
        const { error: signUpError } = await sb.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        setSuccess("Cuenta creada. Revisa tu correo para confirmar, o inicia sesión si la confirmación está deshabilitada.");
        setMode("login");
        return;
      }

      const { error: authError } = await sb.auth.signInWithPassword({
        email,
        password,
      });
      if (authError) {
        setError(authError.message);
        return;
      }
      router.replace("/inicio");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error inesperado al iniciar sesión");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    const { error: oauthError } = await getSupabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/inicio` },
    });
    if (oauthError) {
      setError(oauthError.message);
    }
  }

  async function handleAutoLogin() {
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const sb = getSupabase();
      const { error: authError } = await sb.auth.signInWithPassword({
        email: "josealessandroqc@gmail.com",
        password: "123456",
      });
      if (authError) {
        setError("Error al iniciar sesión con demo: " + authError.message);
        return;
      }
      router.replace("/inicio");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error inesperado al iniciar sesión");
    } finally {
      setLoading(false);
    }
  }

  if (session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-ivory">
        <p className="text-sm text-[var(--olive-mid)]">Redirigiendo...</p>
      </main>
    );
  }

  const inputClass =
    "h-11 rounded-[12px] border border-[var(--muted-light)] bg-white px-3 text-sm text-olive outline-none transition-colors focus:border-[var(--olive)] focus:ring-2 focus:ring-[var(--olive)]/20";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-ivory px-4">
      <div className="mb-8 flex flex-col items-center gap-3">
        <div className="flex items-center" style={{ gap: 10 }}>
          <svg width="40" height="40" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="48" height="48" rx="16" fill="#1DA85A"/>
            <rect x="9" y="11" width="30" height="6" rx="3" fill="white"/>
            <rect x="21" y="17" width="6" height="20" rx="3" fill="white"/>
            <path d="M37 8 L38.5 12 L42 13.5 L38.5 15 L37 19 L35.5 15 L32 13.5 L35.5 12 Z" fill="#FF5733"/>
            <path d="M40 20 L40.8 22 L43 22.8 L40.8 23.6 L40 25.6 L39.2 23.6 L37 22.8 L39.2 22 Z" fill="#FF5733" opacity="0.6"/>
          </svg>
          <span style={{ fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: 800, fontSize: 24, color: '#1DA85A' }}>
            Tesor<span style={{ color: '#FF5733' }}>ito</span>
          </span>
        </div>
        <p className="text-[var(--olive-mid)]" style={{ fontSize: 13.5 }}>
          Gestión financiera para PYMEs peruanas
        </p>
      </div>

      <Card className="w-full max-w-sm border border-[var(--muted)] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-center text-lg font-semibold text-olive">
            {mode === "login" ? "Iniciar sesión" : "Crear cuenta"}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6">
          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-[12px] border border-[var(--muted-light)] bg-white text-sm font-medium text-olive transition-colors hover:border-[var(--olive-light)] hover:bg-[var(--ivory)]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              Continuar con Google
            </button>
            <button
              type="button"
              onClick={() => setShowDemos(!showDemos)}
              className="text-center text-xs font-semibold text-[var(--olive-light)] hover:text-olive underline underline-offset-4 cursor-pointer mt-1"
            >
              {showDemos ? "Ocultar opciones demo" : "Probar con una demo"}
            </button>

            {showDemos && (
              <div className="flex flex-col gap-2 mt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => router.push("/semilla")}
                  className="w-full text-left justify-start"
                >
                  🌱 Probar Plan Semilla (Informal)
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleAutoLogin}
                  disabled={loading}
                  className="w-full text-left justify-start"
                >
                  🚀 Probar Plan Crecimiento (MYPE)
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleAutoLogin}
                  disabled={loading}
                  className="w-full text-left justify-start"
                >
                  💼 Probar Plan Empresarial (Auto-Login)
                </Button>
              </div>
            )}

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-[var(--muted)]" />
              <span className="text-xs text-[var(--olive-light)]">o</span>
              <div className="h-px flex-1 bg-[var(--muted)]" />
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {mode === "signup" && (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="fullName" className="text-sm font-medium text-olive">
                    Nombre completo
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Rosa Mendoza"
                    className={inputClass}
                  />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="email" className="text-sm font-medium text-olive">
                  Correo electrónico
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@empresa.com"
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="password" className="text-sm font-medium text-olive">
                  Contraseña
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className={inputClass}
                />
              </div>

              {error && (
                <p className="rounded-lg bg-[var(--terracotta-bg)] p-2 text-sm text-[var(--terracotta)]" role="alert">
                  {error}
                </p>
              )}

              {success && (
                <p className="rounded-lg bg-[var(--success-bg)] p-2 text-sm text-[var(--success)]" role="status">
                  {success}
                </p>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading
                  ? mode === "login"
                    ? "Ingresando..."
                    : "Creando cuenta..."
                  : mode === "login"
                    ? "Ingresar"
                    : "Crear cuenta"}
              </Button>
            </form>

            <p className="text-center text-sm text-[var(--olive-mid)]">
              {mode === "login" ? (
                <>
                  ¿No tienes cuenta?{" "}
                  <button
                    type="button"
                    onClick={() => { setMode("signup"); setError(null); setSuccess(null); }}
                    className="font-medium text-olive underline underline-offset-2"
                  >
                    Crear cuenta
                  </button>
                </>
              ) : (
                <>
                  ¿Ya tienes cuenta?{" "}
                  <button
                    type="button"
                    onClick={() => { setMode("login"); setError(null); setSuccess(null); }}
                    className="font-medium text-olive underline underline-offset-2"
                  >
                    Iniciar sesión
                  </button>
                </>
              )}
            </p>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
