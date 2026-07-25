# Crece HTML Document Branding Skill

Skill para generar documentos HTML internos con el sistema de diseno inspirado en [thariqs/html-effectiveness](https://thariqs.github.io/html-effectiveness/). Todos los HTMLs futuros en la carpeta `html/` deben seguir este sistema.

---

## Prompt de generacion

Cuando se pida crear un documento HTML, usar el siguiente prompt como base:

```
Genera un documento HTML autocontenido (un solo archivo .html, sin dependencias externas)
siguiendo el sistema de diseno Crece Docs. El documento debe:

1. Usar las CSS custom properties definidas en la paleta de colores
2. Layout de dos columnas: sidebar sticky con navegacion + main content
3. Responsive: en <920px el sidebar se oculta
4. Incluir los componentes necesarios segun el contenido:
   - TL;DR box con borde izquierdo clay
   - Secciones colapsables (details/summary) con flecha clay
   - Tabs con codigo (con JS minimal para toggle)
   - Callouts (neutro, danger, success)
   - Tablas estilizadas
   - DB tables con header slate
   - Badges (bug, ok, info)
   - Blockquotes para citas
   - Diagramas SVG inline para flujos
   - FAQ como dl/dt/dd
5. Todo el CSS y JS debe ser inline (dentro de <style> y <script>)
6. Idioma del contenido: espanol
7. Sin frameworks, sin CDNs, sin fuentes externas
```

---

## Paleta de colores

```css
:root {
  /* ── Base ── */
  --ivory:   #FAF9F5;   /* Fondo de pagina */
  --paper:   #FFFFFF;    /* Fondo de cards, cajas, tablas */
  --slate:   #141413;    /* Texto principal, titulos */

  /* ── Acentos ── */
  --clay:    #D97757;    /* Acento primario: indices, links, highlights, bordes activos */
  --clay-d:  #B85C3E;    /* Clay oscuro para hover */
  --oat:     #E3DACC;    /* Acento secundario: fondos suaves, bordes callout, blockquotes */
  --olive:   #788C5D;    /* Acento terciario: exito, cosas correctas, tenant USER */

  /* ── Semanticos ── */
  --red:     #C0392B;    /* Error, bug, incorrecto */
  --red-bg:  rgba(192,57,43,.07);   /* Fondo error sutil */
  --green-bg:rgba(120,140,93,.10);  /* Fondo exito sutil */

  /* ── Grises (escala de ivory) ── */
  --g100:    #F0EEE6;    /* Fondos muy sutiles, code inline, th background */
  --g200:    #E6E3DA;    /* Bordes internos, separadores */
  --g300:    #D1CFC5;    /* Bordes principales de cards y cajas */
  --g500:    #87867F;    /* Texto secundario, labels, timestamps */
  --g700:    #3D3D3A;    /* Texto body principal */
}
```

### Uso semantico de colores

| Color | Uso principal |
|-------|--------------|
| `--clay` | Indices de seccion, flechas de collapse, tabs activos, links, bordes de TL;DR, badges de acento |
| `--oat` | Fondos de callout neutro, bordes de blockquote, fondos suaves de hover |
| `--olive` | Indicador de "correcto/exito", tenant USER en diagramas, badges OK |
| `--red` | Indicador de "error/bug", badges de bug, callouts de danger |
| `--slate` | Titulos h1-h3, texto enfatizado (bold), header de DB tables |
| `--g700` | Texto body general |
| `--g500` | Texto secundario: labels, where hints, file references, eyebrows |

---

## Tipografia

```css
:root {
  --serif: ui-serif, Georgia, "Times New Roman", serif;
  --sans:  system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --mono:  ui-monospace, "SF Mono", Menlo, Consolas, monospace;
}
```

### Uso por contexto

| Elemento | Font | Size | Weight | Color |
|----------|------|------|--------|-------|
| h1 | `--serif` | `clamp(26px, 4vw, 34px)` | 500 | `--slate` |
| h2 | `--serif` | 22px | 500 | `--slate` |
| h3 | `--serif` | 17px | 500 | `--slate` |
| Body text | `--sans` | 15px | 400 | `--g700` |
| Details body | `--sans` | 14px | 400 | `--g700` |
| Code inline | `--mono` | 12.5px | 400 | hereda |
| Code block | `--mono` | 12.5px | 400 | `--slate` |
| Eyebrow | `--mono` | 11px, uppercase, letter-spacing 0.08em | 400 | `--g500` |
| Section index | `--mono` | 13px | 600 | `--clay` |
| Table header | `--mono` | 11px, uppercase, letter-spacing 0.06em | 400 | `--g500` |
| Nav links | `--sans` | 13px | 400 | `--g700` |
| Badges | `--mono` | 10px, uppercase | 400 | semantico |

---

## Layout

```
┌──────────────────────────────────────────────┐
│ max-width: 1100px, margin: 0 auto            │
│ display: grid                                 │
│ grid-template-columns: 210px minmax(0, 1fr)  │
│ gap: 48px                                     │
│ padding: 56px 24px 120px                      │
│                                               │
│  ┌─────────┐  ┌──────────────────────────┐   │
│  │ Sidebar  │  │ Main content             │   │
│  │ sticky   │  │                          │   │
│  │ top:32px │  │ max-width: 700px (text)  │   │
│  │          │  │                          │   │
│  └─────────┘  └──────────────────────────┘   │
└──────────────────────────────────────────────┘

@media (max-width: 920px): single column, sidebar hidden
```

---

## Componentes

### 1. Eyebrow
Label superior en mono, uppercase, con linea clay a la izquierda.
```html
<div class="eyebrow">Seccion · Subtema · Contexto</div>
```

### 2. TL;DR Box
Resumen clave con borde izquierdo clay.
```html
<div class="tldr" id="tldr">
  <b>TL;DR</b> — Texto del resumen con <code>codigo inline</code>.
</div>
```

### 3. Collapsible (details/summary)
Secciones expandibles con flecha clay rotable.
```html
<details open>
  <summary>Titulo del paso <span class="where">archivo.java:42</span></summary>
  <div class="body">
    <p>Contenido expandido.</p>
  </div>
</details>
```

### 4. Tabs
Toggle entre vistas de codigo. Requiere JS minimal.
```html
<div class="tabs" data-tabs>
  <div class="tabbar">
    <button class="on" data-t="0">Tab 1</button>
    <button data-t="1">Tab 2</button>
  </div>
  <pre class="on"><span class="cm">// comentario</span>
codigo <span class="hl">highlight</span> aqui</pre>
  <pre>segundo tab</pre>
</div>
```

Clases de syntax highlighting:
- `.hl` — highlight principal (clay)
- `.cm` — comentario (g500)
- `.kw` — keyword (olive)

### 5. Callouts
Tres variantes: neutro, danger, success.
```html
<div class="callout">         <!-- neutro: borde oat, fondo oat transparente -->
<div class="callout danger">  <!-- error: borde red, fondo red transparente -->
<div class="callout success"> <!-- ok: borde olive, fondo green transparente -->
  <span class="ico">ICONO</span>
  <div>Texto del callout.</div>
</div>
```

### 6. DB Table
Visualizacion de tabla de base de datos con header slate.
```html
<div class="db-table">
  <div class="db-header">nombre_tabla</div>
  <table>
    <thead><tr><th>col1</th><th>col2</th></tr></thead>
    <tbody><tr><td>data</td><td>data</td></tr></tbody>
  </table>
</div>
```

### 7. Badges
Etiquetas pequenas semanticas.
```html
<span class="badge bug">BUG</span>
<span class="badge ok">CORRECTO</span>
```

### 8. SVG Diagrams
Diagramas inline con la paleta del sistema de diseno. Reglas:
- Usar variables CSS via `var(--color)` directamente en atributos SVG
- Texto: `font-family: var(--sans)`, 11px, fill `var(--g700)`
- Titulos: `font-family: var(--serif)`, 12px, fill `var(--slate)`, font-weight 500
- Labels mono: `font-family: var(--mono)`, 10px
- Rectangulos con `rx="8"` o `rx="10"` para bordes redondeados
- Lineas de conexion: `stroke: var(--g300)`, stroke-width 1.5
- Fondo de nodos: `var(--paper)` con borde `var(--g300)`
- Nodos activos/importantes: borde `var(--clay)` o `var(--olive)`

### 9. FAQ
Lista de preguntas y respuestas.
```html
<dl class="faq">
  <dt>Pregunta aqui?</dt>
  <dd>Respuesta aqui.</dd>
</dl>
```

### 10. Blockquote
Para citas textuales.
```html
<blockquote>
  <strong>Texto citado en bold</strong> continuacion normal.
</blockquote>
```

### 11. Tables
Tablas de datos con headers mono uppercase.
```html
<table>
  <thead><tr><th>Col</th><th>Col</th></tr></thead>
  <tbody><tr><td>Data</td><td>Data</td></tr></tbody>
</table>
```

### 12. Code Blocks (standalone)
```html
<pre class="code-block">
codigo aqui
</pre>
```

---

## JavaScript minimal

El unico JS necesario es para los tabs:

```javascript
document.querySelectorAll("[data-tabs]").forEach(box => {
  const btns = box.querySelectorAll("button");
  const panes = box.querySelectorAll("pre");
  btns.forEach(b => b.addEventListener("click", () => {
    btns.forEach(x => x.classList.remove("on"));
    panes.forEach(x => x.classList.remove("on"));
    b.classList.add("on");
    panes[+b.dataset.t].classList.add("on");
  }));
});
```

---

## Espaciado

| Contexto | Valor |
|----------|-------|
| Padding de pagina | `56px 24px 120px` |
| Gap sidebar-main | `48px` |
| Margin entre secciones (h2) | `44px 0 14px` |
| Margin entre subsecciones (h3) | `24px 0 10px` |
| Padding interno de cards/boxes | `14px 16px` |
| Gap entre cards | `14px` |
| Border-radius cards | `10px` |
| Border-radius badges | `999px` |
| Border-width standard | `1.5px` |

---

## Bordes y sombras

- Border standard: `1.5px solid var(--g300)`
- Border activo: `1.5px solid var(--slate)` o color semantico
- TL;DR border-left: `3px solid var(--clay)`
- Blockquote border-left: `3px solid var(--oat)`
- Nav links border-left: `2px solid var(--g300)`, hover: `var(--slate)`
- Sin box-shadow por defecto (estetica flat/editorial)
- Hover en cards (si aplica): `box-shadow: 0 10px 30px rgba(20,20,19,.10)`

---

## Principios de diseno

1. **Autocontenido**: Un solo archivo .html. Sin CDNs, sin fuentes externas, sin frameworks.
2. **Editorial, no tech**: Estetica de revista/blog, no de dashboard SaaS. Serif para titulos, sans para body.
3. **Calido, no frio**: La paleta es ivory/oat/clay, no gris/azul/blanco puro. El fondo es `#FAF9F5`, no `#FFF`.
4. **Legible**: Max-width de 700px para texto. Line-height de 1.65. Contraste suficiente pero no harsh.
5. **Componentes, no paredes de texto**: Usar collapsibles, tabs, callouts, diagramas SVG, badges para romper la monotonia.
6. **Navegacion sticky**: Sidebar con links a secciones para documentos largos.
7. **Code-aware**: Syntax highlighting manual con clases `.hl`, `.cm`, `.kw`. Sin libreria externa.
8. **Responsive**: Two-column > 920px, single-column mobile.

---

## Estructura HTML base

```html
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Titulo — Crece</title>
<style>
  /* Copiar las CSS custom properties y estilos base de este skill */
</style>
</head>
<body>
<div class="page">
  <nav class="side">
    <div class="label">En esta pagina</div>
    <!-- Links a secciones -->
    <div class="files">
      <div class="label">Archivos clave</div>
      <!-- code refs -->
    </div>
  </nav>
  <main>
    <header>
      <div class="eyebrow">Contexto · Subtema</div>
      <h1>Titulo con <em>acento</em></h1>
      <div class="tldr" id="tldr">
        <b>TL;DR</b> — Resumen.
      </div>
    </header>
    <!-- Secciones con h2, h3, componentes -->
    <footer>
      <span class="k">Pie de pagina.</span>
      <span>Fecha</span>
    </footer>
  </main>
</div>
<script>/* tabs JS */</script>
</body>
</html>
```

---

## Referencia visual

Basado en: [The unreasonable effectiveness of HTML](https://thariqs.github.io/html-effectiveness/) por Thariq Shihipar. Adaptado para documentacion interna de Crece.
