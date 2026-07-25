# KRECE — BRANDING SKILL
## Guía de Identidad Visual para Claude

Usa esta skill cada vez que generes contenido visual, componentes UI, slides, landing, o cualquier material de Krece.

---

## PRODUCTO

**Krece** es un compañero financiero para PYMEs peruanas formales que aún gestionan su tesorería en Excel. El agente de IA les dice quién les depositó, qué facturas están vencidas, y cuándo se podrían quedar sin saldo — en lenguaje simple, sin necesitar contador.

**Visión:** Ser el puente hacia la formalización — mostrarle a una PYME informal cuánto está dejando sobre la mesa, para que la formalización sea una decisión que ella quiera tomar.

**Usuario principal:** Rosa — dueña de una PYME peruana recién formalizada, RUC persona natural, NRUS, factura entre S/3,000 y S/6,000 al mes. No tiene contador. Su mayor miedo el último viernes del mes es no saber si le alcanza para pagar planilla.

**Tagline:** *"Krece — donde tu plata se convierte en decisiones."*

---

## PALETA DE COLOR

### Colores principales
| Token | Hex | Uso |
|-------|-----|-----|
| `--color-primary` | `#1DA85A` | Verde principal — botones primarios, headers, logo background |
| `--color-accent` | `#FF5733` | Coral vibrante — CTAs secundarios, badges de alerta, acento del logo |
| `--color-dark` | `#0D2E1A` | Fondos oscuros, texto sobre fondos claros |

### Colores de superficie
| Token | Hex | Uso |
|-------|-----|-----|
| `--color-surface` | `#F0FBF4` | Fondo principal de la app |
| `--color-surface-accent` | `#FFF2EE` | Fondo de elementos con acento coral |
| `--color-white` | `#FFFFFF` | Cards, modales |
| `--color-border` | `#E2F0E8` | Bordes sutiles |

### Colores semánticos
| Token | Hex | Uso |
|-------|-----|-----|
| `--color-success` | `#1DA85A` | Conciliado, pagado |
| `--color-warning` | `#F59E0B` | Por vencer |
| `--color-danger` | `#FF5733` | Vencido, alerta |
| `--color-pending` | `#6B7280` | Pendiente, sin identificar |

### Cards de estado (estilo dashboard referencia)
- **Pagado/Conciliado** → fondo `#1DA85A`, texto blanco
- **Por vencer** → fondo `#F59E0B`, texto blanco
- **Vencido** → fondo `#FF5733`, texto blanco

---

## TIPOGRAFÍA

### Fuentes
```css
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&family=Inter:wght@400;500;600&display=swap');
```

| Rol | Fuente | Peso | Uso |
|-----|--------|------|-----|
| Display / Logo | Plus Jakarta Sans | 800 | Titulares hero, nombre del producto |
| Heading | Plus Jakarta Sans | 700 | Títulos de sección, cards |
| Subheading | Plus Jakarta Sans | 600 | Subtítulos, labels importantes |
| Body | Inter | 400 | Texto corrido, descripciones |
| Label | Inter | 600 | Tags, badges, metadatos |
| Mono | monospace | 400 | Códigos, hexes, datos técnicos |

### Escala tipográfica
```css
--text-xs: 11px;
--text-sm: 13px;
--text-base: 15px;
--text-lg: 18px;
--text-xl: 22px;
--text-2xl: 28px;
--text-3xl: 36px;
--text-display: 48px;
```

---

## LOGO

### Concepto
**T con destello** — Letra T blanca en caja verde redondeada con destello coral en la esquina superior derecha. El destello = el momento en que el negocio de Rosa "enciende".

### SVG — Icon (48x48)
```svg
<svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="48" height="48" rx="16" fill="#1DA85A"/>
  <rect x="9" y="11" width="30" height="6" rx="3" fill="#white"/>
  <rect x="21" y="17" width="6" height="20" rx="3" fill="#white"/>
  <path d="M37 8 L38.5 12 L42 13.5 L38.5 15 L37 19 L35.5 15 L32 13.5 L35.5 12 Z" fill="#FF5733"/>
  <path d="M40 20 L40.8 22 L43 22.8 L40.8 23.6 L40 25.6 L39.2 23.6 L37 22.8 L39.2 22 Z" fill="#FF5733" opacity="0.6"/>
</svg>
```

### Wordmark
```html
<span style="font-family:'Plus Jakarta Sans'; font-weight:800; color:#1DA85A;">
  Tesor<span style="color:#FF5733">ito</span>
</span>
```

### Variantes
| Variante | Fondo | Logo bg | Wordmark |
|----------|-------|---------|----------|
| Light | `#F0FBF4` | `#1DA85A` | Primary + Accent |
| Dark | `#0D2E1A` | `#FF5733` | Blanco + Accent |
| White | `#FFFFFF` | `#1DA85A` | Primary + Accent |
| Icon only | cualquiera | `#1DA85A` | — |

### Tamaños mínimos
- Favicon: 16px
- Navbar mobile: 28px
- Navbar desktop: 40px
- Hero/splash: 80px+

---

## COMPONENTES UI

### Botones
```css
/* Primary */
background: #1DA85A;
color: #fff;
border-radius: 10px;
padding: 12px 20px;
font-family: Plus Jakarta Sans;
font-weight: 700;
font-size: 14px;

/* Accent / CTA urgente */
background: #FF5733;
color: #fff;

/* Ghost */
background: transparent;
border: 2px solid #1DA85A;
color: #1DA85A;
```

### Cards de estado (dashboard)
```css
/* Pagado */
background: #1DA85A; color: #fff; border-radius: 14px; padding: 20px;

/* Por vencer */
background: #F59E0B; color: #fff; border-radius: 14px; padding: 20px;

/* Vencido */
background: #FF5733; color: #fff; border-radius: 14px; padding: 20px;
```

### Badges inline
```css
/* Conciliado */
background: #E8F8EF; color: #1DA85A; border-radius: 99px; padding: 3px 10px; font-size: 11px; font-weight: 600;

/* Por confirmar */
background: #FFF2EE; color: #CC3311; border-radius: 99px; padding: 3px 10px;

/* Vencido */
background: #FFF2EE; color: #FF5733; border-radius: 99px; padding: 3px 10px;
```

### Border radius
```css
--radius-sm: 8px;    /* badges, chips */
--radius-md: 12px;   /* inputs, small cards */
--radius-lg: 16px;   /* cards principales */
--radius-xl: 24px;   /* modales, panels grandes */
--radius-full: 99px; /* pills, badges */
```

---

## TONO Y VOZ

### Personalidad
- **Cercano** — habla como un amigo que sabe de finanzas, no como un banco
- **Claro** — sin jerga contable, sin tecnicismos
- **Empoderador** — le da a Rosa el control de su negocio
- **Honesto** — nunca promete lo que no puede cumplir

### Microcopy
| Situación | ❌ Evitar | ✅ Usar |
|-----------|----------|---------|
| Estado vacío | "No hay datos disponibles" | "Todavía no tienes facturas registradas" |
| Error | "Error 404" | "Algo salió mal, intenta de nuevo" |
| Carga | "Cargando..." | "Un momento, estamos buscando tus movimientos" |
| Éxito | "Operación completada" | "¡Listo! Tu factura quedó registrada" |
| CTA principal | "Submit" | "Ver mi plata" / "Empezar ahora" |

### Ejemplos de mensajes del agente Krece
- *"Esta semana cobraste S/3,200 más que la semana pasada. Vas bien 📈"*
- *"Ojo — el viernes podrías quedarte sin saldo si no cobras a estos 2 clientes"*
- *"Encontré un depósito sin identificar de S/1,850. ¿De quién crees que es?"*
- *"Ya enviamos el recordatorio de cobranza a Bodega Flores SAC"*

---

## ESPACIADO

```css
--space-1: 4px;
--space-2: 8px;
--space-3: 12px;
--space-4: 16px;
--space-5: 20px;
--space-6: 24px;
--space-8: 32px;
--space-10: 40px;
--space-12: 48px;
```

---

## SOMBRAS

```css
--shadow-sm: 0 1px 4px rgba(0,0,0,0.06);
--shadow-md: 0 2px 12px rgba(0,0,0,0.08);
--shadow-lg: 0 4px 24px rgba(0,0,0,0.10);
```

---

## REGLAS DE USO

### Siempre
- Usar Plus Jakarta Sans para cualquier texto de marca o UI relevante
- Mantener el verde `#1DA85A` como color dominante
- El coral `#FF5733` es acento — no lo uses en más del 20% de la interfaz
- Cards de estado (Pagado/Por vencer/Vencido) siempre con fondo sólido de color
- Border radius mínimo `--radius-md` (12px) — nada con esquinas muy cuadradas

### Nunca
- No uses el verde en texto pequeño sobre fondo blanco (contraste insuficiente)
- No mezcles Plus Jakarta Sans y otra fuente display en el mismo componente
- No uses más de 3 colores en un mismo componente
- No cambies los colores semánticos (success/warning/danger)
- No uses sombras muy pesadas — Krece es ligero y cercano, no corporativo

---

## CONTEXTO DE PRODUCTO

### Módulos principales
- **Dashboard** — saldo, movimientos, flujo de caja, alertas
- **Conciliación** — cruzar facturas con movimientos bancarios, identificar ordenante
- **Cobranzas** — facturas por cobrar, vencidas, recordatorios automáticos
- **Agente Krece** — chat de IA para preguntas en lenguaje natural
- **Flujo de caja** — predicción de cuándo se queda sin saldo

### Estados de comprobantes
- **Conciliado** → verde `#1DA85A`
- **Por vencer** → amarillo `#F59E0B`
- **Vencido** → coral `#FF5733`
- **Pendiente** → gris `#6B7280`
- **Por confirmar ordenante** → amarillo suave

### Integración clave
- Conexión SUNAT (facturas electrónicas)
- Conexión cuentas bancarias (BCP, BBVA, Interbank, Scotiabank)
- WhatsApp (onboarding informal — foto de cuaderno)
- API para ERPs externos
