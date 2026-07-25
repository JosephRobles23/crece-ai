import Link from "next/link";

function Logo({ size = "lg" }: { size?: "sm" | "lg" }) {
  const dim = size === "lg" ? 40 : 32;
  const nameSize = size === "lg" ? 24 : 20;

  return (
    <div className="flex items-center" style={{ gap: 10 }}>
      <svg width={dim} height={dim} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="48" height="48" rx="16" fill="#1DA85A"/>
        <rect x="9" y="11" width="30" height="6" rx="3" fill="white"/>
        <rect x="21" y="17" width="6" height="20" rx="3" fill="white"/>
        <path d="M37 8 L38.5 12 L42 13.5 L38.5 15 L37 19 L35.5 15 L32 13.5 L35.5 12 Z" fill="#FF5733"/>
        <path d="M40 20 L40.8 22 L43 22.8 L40.8 23.6 L40 25.6 L39.2 23.6 L37 22.8 L39.2 22 Z" fill="#FF5733" opacity="0.6"/>
      </svg>
      <span style={{ fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: 800, fontSize: nameSize, color: '#1DA85A' }}>
        Tesor<span style={{ color: '#FF5733' }}>ito</span>
      </span>
    </div>
  );
}

const CheckIcon = () => (
  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 mt-0.5 text-[var(--success)]">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

// Lock replaces X for blocked features — communicates "upgrade" not "missing"
const LockIcon = () => (
  <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 mt-0.5 text-[var(--olive-light)]">
    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const WhatsAppIcon = () => (
  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 11.5a8.38 8.38 0 0 1-9 8.4L3 21l1.1-4.5A8.38 8.38 0 1 1 21 11.5Z" />
  </svg>
);

const WHATSAPP_URL = "https://wa.me/51944978377?text=Hola%20Matthew%2C%20me%20interesa%20Krece.%20%C2%BFPuedes%20darme%20m%C3%A1s%20informaci%C3%B3n%3F";

type Feature = { text: string; included: true } | { text: string; included: false; nudge?: string };

const plans: {
  name: string;
  subtitle: string;
  price: string;
  priceFrom?: boolean;
  period: string;
  tagline: string;
  highlight: boolean;
  badge: string | null;
  features: Feature[];
  cta: { label: string; href: string; style: "primary" | "outline"; external?: boolean };
  whatsapp: boolean;
}[] = [
  {
    name: "Semilla",
    subtitle: "El Informal",
    price: "S/ 0",
    period: "/mes",
    tagline: "Ordena tu plata y aprende las reglas del juego financiero sin costo.",
    highlight: false,
    badge: null,
    features: [
      { text: "Dashboard: ingresos vs egresos simplificado", included: true },
      { text: "Captura: fotos de boletas y registro manual", included: true },
      { text: "Flujo de caja: visibilidad de liquidez", included: true },
      { text: "Aprendizaje: guías para sacar tu RUC 10", included: true },
      { text: "Asistente IA básico (consultas simples)", included: true },
      {
        text: "Integraciones SUNAT y banco",
        included: false,
        nudge: "Necesitas RUC · Ve a Aprendizaje para obtenerlo gratis",
      },
      {
        text: "Comprobantes electrónicos (RVIE / RCE)",
        included: false,
        nudge: "Disponible con RUC activo",
      },
    ],
    cta: { label: "Empezar gratis", href: "/login", style: "outline" },
    whatsapp: false,
  },
  {
    name: "Crecimiento",
    subtitle: "El Independiente (RUC 10)",
    price: "S/ 49",
    priceFrom: true,
    period: "/mes",
    tagline: "Automatiza tu relación con SUNAT y deja de perder fines de semana cuadrando cuentas.",
    highlight: true,
    badge: "Más popular",
    features: [
      { text: "Todo lo del plan Semilla", included: true },
      { text: "Integraciones: SIRE SUNAT + extractos bancarios", included: true },
      { text: "Comprobantes electrónicos (RVIE / RCE)", included: true },
      { text: "Conciliación automática con IA", included: true },
      { text: "Aprobaciones (human-in-the-loop)", included: true },
      { text: "Asistente IA estándar (IGV, SUNAT, caja)", included: true },
      {
        text: "Reportes ejecutivos en Excel y PDF",
        included: false,
        nudge: "Disponible en Plan Empresarial",
      },
    ],
    cta: { label: "Comenzar ahora", href: "/login", style: "primary" },
    whatsapp: true,
  },
  {
    name: "Empresarial",
    subtitle: "PYME Establecida (RUC 20)",
    price: "S/ 129",
    priceFrom: true,
    period: "/mes",
    tagline: "Visibilidad total, reportes automáticos y control para todo tu equipo.",
    highlight: false,
    badge: null,
    features: [
      { text: "Acceso completo a todos los módulos", included: true },
      { text: "Reportes: Flujo de caja y morosidad en Excel", included: true },
      { text: "Multi-usuario (dueño + asistente + contador)", included: true },
      { text: "Asistente IA Pro: análisis financiero avanzado", included: true },
      { text: "Proyecciones y escenarios de quiebre de caja", included: true },
      { text: "Soporte prioritario por WhatsApp", included: true },
      { text: "Capacitación personalizada para tu equipo", included: true },
    ],
    cta: { label: "Consultar con asesor", href: WHATSAPP_URL, style: "outline", external: true },
    whatsapp: false,
  },
];

const features = [
  {
    icon: (
      <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 7h11" />
        <path d="m13 4 3 3-3 3" />
        <path d="M20 17H9" />
        <path d="m11 14-3 3 3 3" />
      </svg>
    ),
    title: "Conciliacion automatica",
    description:
      "Cruza tus comprobantes de SUNAT con los movimientos del banco. Krece sugiere los matches y tu apruebas con un click.",
  },
  {
    icon: (
      <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 11.5a8.38 8.38 0 0 1-9 8.4L3 21l1.1-4.5A8.38 8.38 0 1 1 21 11.5Z" />
      </svg>
    ),
    title: "Asistente con IA",
    description:
      "Preguntale a Krece como va tu caja, quien te debe, o pidele un reporte. Responde en lenguaje natural, sin menus complicados.",
  },
  {
    icon: (
      <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 17l5-5 4 3 7-8" />
        <path d="M16 4h4v4" />
      </svg>
    ),
    title: "Flujo de caja en vivo",
    description:
      "Visualiza tus ingresos y egresos proyectados vs reales. Alertas automaticas cuando tu saldo puede quedar en rojo.",
  },
  {
    icon: (
      <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 20V9M10 20V4M16 20v-7M22 20H2" />
      </svg>
    ),
    title: "Reportes en un click",
    description:
      "Genera reportes de morosidad, conciliacion y flujo de caja en Excel o PDF. Dashboards embebidos para visualizar al instante.",
  },
];

const steps = [
  { number: "1", title: "Conecta tu SUNAT", description: "Ingresa tu Clave SOL y Krece sincroniza automaticamente tus comprobantes de venta y compra." },
  { number: "2", title: "Sube tu estado de cuenta", description: "Arrastra el PDF o Excel de tu banco. Krece parsea los movimientos automaticamente." },
  { number: "3", title: "Aprueba las sugerencias", description: "Revisa los matches que Krece propone y confirma con un click. Tu tienes el control." },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[var(--ivory)]">
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-4 md:px-12 lg:px-20">
        <Logo size="sm" />
        <div className="flex items-center gap-3">
          <a
            href="#precios"
            className="hidden sm:block rounded-[12px] px-4 py-2 text-sm font-medium text-[var(--olive)] transition-colors hover:bg-[var(--muted)]/50"
          >
            Precios
          </a>
          <Link
            href="/login"
            className="rounded-[12px] px-4 py-2 text-sm font-medium text-[var(--olive)] transition-colors hover:bg-[var(--muted)]/50"
          >
            Ingresar
          </Link>
          <Link
            href="/login"
            className="rounded-[12px] bg-[var(--olive)] px-5 py-2 text-sm font-medium text-[var(--ivory)] transition-colors hover:bg-[var(--olive-mid)]"
          >
            Comenzar gratis
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="mx-auto max-w-4xl px-6 pb-20 pt-16 text-center md:px-12 md:pt-24">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-[var(--lime)]/30 px-4 py-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--success)]" />
          <span className="text-xs font-medium text-[var(--olive)]">
            Conectado con SUNAT SIRE
          </span>
        </div>

        <h1
          className="mb-6 text-[var(--olive)]"
          style={{
            fontFamily: "'Fraunces', serif",
            fontSize: "clamp(2rem, 5vw, 3.25rem)",
            fontWeight: 600,
            lineHeight: 1.15,
          }}
        >
          Deja de perseguir facturas.
          <br />
          <span className="text-[var(--olive-mid)]">
            Krece concilia por ti.
          </span>
        </h1>

        <p
          className="mx-auto mb-10 max-w-2xl text-[var(--olive-mid)]"
          style={{ fontSize: "1.125rem", lineHeight: 1.6 }}
        >
          La plataforma financiera para PYMEs peruanas que conecta tus
          comprobantes de SUNAT con tu banco, proyecta tu flujo de caja y te
          avisa antes de que falte plata. Todo desde un chat con IA.
        </p>

        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/login"
            className="inline-flex h-12 items-center rounded-[12px] bg-[var(--olive)] px-8 text-base font-medium text-[var(--lime)] transition-colors hover:bg-[var(--olive-mid)]"
          >
            Empezar ahora
          </Link>
          <a
            href="#como-funciona"
            className="inline-flex h-12 items-center rounded-[12px] border-2 border-[var(--olive)] px-8 text-base font-medium text-[var(--olive)] transition-colors hover:bg-[var(--olive)] hover:text-[var(--ivory)]"
          >
            Ver como funciona
          </a>
        </div>
      </section>

      {/* Features */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-5xl px-6 md:px-12">
          <h2 className="mb-4 text-center text-2xl font-semibold text-[var(--olive)]">
            Todo lo que tu contador hace en Excel, automatizado
          </h2>
          <p className="mx-auto mb-14 max-w-xl text-center text-[var(--olive-mid)]">
            Krece lee tus datos de SUNAT, los cruza con tu banco y te da
            visibilidad financiera en tiempo real.
          </p>

          <div className="grid gap-6 sm:grid-cols-2">
            {features.map((f) => (
              <div
                key={f.title}
                className="rounded-[16px] border border-[var(--muted)] bg-[var(--ivory)] p-6 transition-colors hover:border-[var(--olive-light)]"
              >
                <div className="mb-3 inline-flex rounded-[12px] bg-[var(--lime)]/30 p-2.5 text-[var(--olive)]">
                  {f.icon}
                </div>
                <h3 className="mb-1.5 text-base font-semibold text-[var(--olive)]">
                  {f.title}
                </h3>
                <p className="text-sm leading-relaxed text-[var(--olive-mid)]">
                  {f.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="como-funciona" className="py-20">
        <div className="mx-auto max-w-3xl px-6 md:px-12">
          <h2 className="mb-4 text-center text-2xl font-semibold text-[var(--olive)]">
            Tres pasos. Cero Excel.
          </h2>
          <p className="mx-auto mb-14 max-w-xl text-center text-[var(--olive-mid)]">
            Conecta, sube y aprueba. Krece hace el trabajo pesado.
          </p>

          <div className="flex flex-col gap-8">
            {steps.map((s) => (
              <div key={s.number} className="flex gap-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--olive)] text-sm font-bold text-[var(--lime)]">
                  {s.number}
                </div>
                <div>
                  <h3 className="mb-1 text-base font-semibold text-[var(--olive)]">
                    {s.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--olive-mid)]">
                    {s.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="precios" className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-6 md:px-12">
          <div className="mb-12 text-center">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[var(--lime)]/30 px-4 py-1.5">
              <span className="text-xs font-medium text-[var(--olive)]">Planes y Precios</span>
            </div>
            <h2
              className="mb-3 text-[var(--olive)]"
              style={{
                fontFamily: "'Fraunces', serif",
                fontSize: "clamp(1.75rem, 3.5vw, 2.5rem)",
                fontWeight: 600,
              }}
            >
              El plan correcto para tu negocio
            </h2>
            <p className="mx-auto max-w-xl text-[var(--olive-mid)]">
              Empieza gratis y escala cuando lo necesites. Sin compromisos, sin letra chica.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`relative flex flex-col rounded-[20px] border-2 p-6 transition-all ${
                  plan.highlight
                    ? "border-[var(--olive)] shadow-lg shadow-[var(--olive)]/10"
                    : "border-[var(--muted)] hover:border-[var(--olive-light)]"
                }`}
                style={{ background: plan.highlight ? "var(--ivory)" : "white" }}
              >
                {plan.badge && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--olive)] px-4 py-1 text-xs font-semibold text-[var(--lime)]">
                      <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" /><path d="M5 21h14" />
                      </svg>
                      {plan.badge}
                    </span>
                  </div>
                )}

                {/* Plan header */}
                <div className="mb-6 text-center">
                  <h3
                    className="text-xl font-bold text-[var(--olive)]"
                    style={{ fontFamily: "'Fraunces', serif" }}
                  >
                    {plan.name}
                  </h3>
                  <p className="mb-3 text-xs font-medium text-[var(--olive-light)]">{plan.subtitle}</p>
                  <div className="mb-2">
                    {plan.priceFrom && (
                      <span className="text-xs text-[var(--olive-light)] mr-1">desde</span>
                    )}
                    <span
                      style={{
                        fontFamily: "'Fraunces', serif",
                        fontSize: "2.25rem",
                        fontWeight: 700,
                        color: "var(--olive)",
                      }}
                    >
                      {plan.price}
                    </span>
                    {plan.period && (
                      <span className="text-sm text-[var(--olive-light)]">{plan.period}</span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--olive-mid)]">{plan.tagline}</p>
                </div>

                {/* Feature list */}
                <ul className="mb-8 flex flex-col gap-3 flex-1">
                  {plan.features.map((feat) => (
                    <li key={feat.text} className="flex flex-col gap-0.5">
                      <div className="flex items-start gap-2.5">
                        {feat.included ? <CheckIcon /> : <LockIcon />}
                        <span
                          className={`text-sm leading-snug ${
                            feat.included
                              ? "text-[var(--olive)]"
                              : "text-[var(--olive-light)]"
                          }`}
                        >
                          {feat.text}
                        </span>
                      </div>
                      {!feat.included && "nudge" in feat && feat.nudge && (
                        <p className="ml-6 text-[10px] leading-snug text-[var(--olive-light)] italic">
                          {feat.nudge}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                {plan.cta.external ? (
                  <a
                    href={plan.cta.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-[12px] text-sm font-semibold transition-colors ${
                      plan.cta.style === "primary"
                        ? "bg-[var(--olive)] text-[var(--lime)] hover:bg-[var(--olive-mid)]"
                        : "border-2 border-[var(--olive)] text-[var(--olive)] hover:bg-[var(--olive)] hover:text-[var(--ivory)]"
                    }`}
                  >
                    <WhatsAppIcon />
                    {plan.cta.label}
                  </a>
                ) : (
                  <Link
                    href={plan.cta.href}
                    className={`inline-flex h-11 w-full items-center justify-center rounded-[12px] text-sm font-semibold transition-colors ${
                      plan.cta.style === "primary"
                        ? "bg-[var(--olive)] text-[var(--lime)] hover:bg-[var(--olive-mid)]"
                        : "border-2 border-[var(--olive)] text-[var(--olive)] hover:bg-[var(--olive)] hover:text-[var(--ivory)]"
                    }`}
                  >
                    {plan.cta.label}
                  </Link>
                )}

                {plan.whatsapp && (
                  <a
                    href={WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[12px] border-2 border-[var(--muted)] text-sm font-medium text-[var(--olive-mid)] transition-colors hover:border-[var(--olive-light)] hover:text-[var(--olive)]"
                  >
                    <WhatsAppIcon />
                    Consultar con asesor
                  </a>
                )}
              </div>
            ))}
          </div>

          {/* Advisor contact note */}
          <p className="mt-8 text-center text-sm text-[var(--olive-mid)]">
            ¿Tienes dudas? Habla directamente con{" "}
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--olive)] underline underline-offset-2 hover:text-[var(--olive-mid)]"
            >
              Matthew Zegarra · Asesor · +51 944 978 377
            </a>
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[var(--olive)] py-16">
        <div className="mx-auto max-w-3xl px-6 text-center md:px-12">
          <h2
            className="mb-4 text-[var(--ivory)]"
            style={{
              fontFamily: "'Fraunces', serif",
              fontSize: "clamp(1.5rem, 3vw, 2rem)",
              fontWeight: 600,
            }}
          >
            Deja de adivinar cuanto tienes. Empieza a saberlo.
          </h2>
          <p className="mb-8 text-[var(--olive-light)]">
            Prueba Krece gratis y descubre cuanto tiempo le devuelves a tu
            negocio.
          </p>
          <Link
            href="/login"
            className="inline-flex h-12 items-center rounded-[12px] bg-[var(--lime)] px-8 text-base font-semibold text-[var(--olive)] transition-colors hover:bg-[var(--lime)]/80"
          >
            Crear cuenta gratis
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--muted)] bg-[var(--ivory)] px-6 py-8 md:px-12 lg:px-20">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 sm:flex-row">
          <Logo size="sm" />
          <p className="text-xs text-[var(--olive-light)]">
            &copy; 2026 Krece. Hecho en Peru.
          </p>
        </div>
      </footer>

      {/* WhatsApp floating button */}
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105"
        style={{ background: "#25D366" }}
        title="Hablar con Matthew Zegarra - Asesor"
      >
        <svg width={28} height={28} viewBox="0 0 24 24" fill="white">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
          <path d="M12.004 2C6.477 2 2 6.477 2 12c0 1.989.583 3.842 1.585 5.395L2 22l4.77-1.55A9.959 9.959 0 0 0 12.004 22C17.531 22 22 17.523 22 12S17.531 2 12.004 2zm0 18.214a8.213 8.213 0 0 1-4.19-1.148l-.3-.178-3.112 1.011.987-3.02-.196-.31A8.214 8.214 0 1 1 12.004 20.214z"/>
        </svg>
      </a>
    </div>
  );
}
