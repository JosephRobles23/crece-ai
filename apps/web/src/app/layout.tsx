import type { Metadata, Viewport } from "next";
import "@crece/ui/globals.css";
import { AuthProvider } from "@/lib/auth-context";

export const metadata: Metadata = {
  title: "Crece",
  description: "SaaS de gestión financiera para PYMEs peruanas",
  icons: {
    icon: "/favicon.png",
    apple: "/favicon.png",
  },
  // iOS ignores the web manifest for standalone mode; these are what make an
  // installed Crece open without Safari chrome.
  appleWebApp: {
    capable: true,
    title: "Crece",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  // Design System Galo: olive.
  themeColor: "#3F4633",
  width: "device-width",
  initialScale: 1,
  // Keep pinch-zoom available — this is a data-dense accounting app.
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
