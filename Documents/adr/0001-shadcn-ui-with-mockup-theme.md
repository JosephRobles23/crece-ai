# ADR-0001: Shadcn/ui with Mockup Theme for Product Design System

## Context
Krece needs a design system for the product UI (the SaaS that end users see). Two visual references exist: a BRANDING-SKILL for internal documentation (clay/oat editorial style) and a product mockup (olive/lime functional style). The team has 3 devs and needs a component library that's fast to adopt without building from scratch.

## Decision
Use Shadcn/ui as the component base with a custom theme that implements the mockup's exact palette and typography:

- **Palette:** olive `#3F4633`, lime `#E7FE7B`, ivory `#FBFAF7`, + semantic colors (terracotta, gold, green)
- **Typography:** `Fraunces` (serif) for H1 hero headings only; `IBM Plex Sans` for everything else
- **Radii:** 12-16px cards/nav, 999px badges/FAB
- **Source of truth:** `Mockup_Web_Krece.html`, not BRANDING-SKILL
- **Location:** `packages/ui`

The BRANDING-SKILL (clay/oat/ivory, editorial aesthetic) remains the standard for internal documentation in `Documents/html/` only. The two systems do not mix.

## Consequences
- (+) Accessible, tested components out-of-the-box from Shadcn
- (+) Headless architecture allows full theme override without hacks
- (+) Single source of truth for product visuals (the mockup)
- (-) Devs must use the Krece theme, not Shadcn defaults — enforced via packages/ui exports
- (-) Two fonts to load (Fraunces + IBM Plex Sans) — mitigate with `font-display: swap` and optional self-hosting
