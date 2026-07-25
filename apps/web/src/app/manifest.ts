import type { MetadataRoute } from "next";

/**
 * PWA manifest (App Router route → /manifest.webmanifest).
 *
 * NOTE ON ICONS: browsers require a 192x192 and a 512x512 icon before they will
 * offer to install the app. The current `favicon.png` is 56x47, so those two
 * files are referenced here but still need to be produced by design and dropped
 * into `public/`. Until then the app runs offline fine but will not be
 * installable.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Crece — Gestión financiera para PYMEs",
    short_name: "Crece",
    description:
      "Lee comprobantes de SUNAT, concilia contra bancos y proyecta tu flujo de caja.",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "es-PE",
    // Design System Galo: ivory background, olive theme.
    background_color: "#FBFAF7",
    theme_color: "#3F4633",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      // No maskable variant yet. A non-maskable image declared as `maskable`
      // gets cropped into the platform's safe zone, so listing one that is not
      // designed for it would look worse than omitting it. Add a dedicated
      // 512x512 with the icon inside the inner 80% circle when design provides it.
    ],
  };
}
