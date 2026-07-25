"use client";

import { createContext, useContext, useCallback, useEffect } from "react";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";

const TOUR_KEY = "krece-onboarding-seen";

type OnboardingTourContextType = {
  startOnboardingTour: () => void;
};

const OnboardingTourContext = createContext<OnboardingTourContextType>({
  startOnboardingTour: () => {},
});

export function useOnboardingTour() {
  return useContext(OnboardingTourContext);
}

export function OnboardingTourProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const startOnboardingTour = useCallback(() => {
    if (window.innerWidth < 768) return;

    const d = driver({
      showProgress: true,
      animate: true,
      overlayColor: "rgba(15, 23, 42, 0.65)",
      stagePadding: 8,
      stageRadius: 12,
      popoverClass: "crece-tour crece-tour--onboarding",
      nextBtnText: "Siguiente",
      prevBtnText: "Anterior",
      doneBtnText: "¡Listo, entendido!",
      progressText: "{{current}} de {{total}}",
      steps: [
        {
          popover: {
            title: "Bienvenido a Crece",
            description:
              "Le vamos a mostrar las secciones principales de la plataforma. Es un recorrido corto y puede repetirlo cuando quiera.",
          },
        },
        {
          element: "#onboarding-sidebar",
          popover: {
            title: "Este es su menú principal",
            description:
              "Desde aquí puede ir a cualquier sección de Crece. Siempre está visible a la izquierda de su pantalla.",
            side: "right" as const,
            align: "center" as const,
          },
        },
        {
          element: "#onboarding-nav-inicio",
          popover: {
            title: "Inicio — Su panel ejecutivo",
            description:
              "Aquí verá un resumen de las finanzas de su empresa: saldo, ingresos, egresos y alertas importantes del día.",
            side: "right" as const,
            align: "start" as const,
          },
        },
        {
          element: "#onboarding-nav-asistente",
          popover: {
            title: "Asistente — Pregunte lo que necesite",
            description:
              "Nuestro asistente inteligente responde sus preguntas sobre finanzas, comprobantes y más. Escríbale como si fuera un chat normal.",
            side: "right" as const,
            align: "start" as const,
          },
        },
        {
          element: "#onboarding-nav-captura",
          popover: {
            title: "Captura — Suba sus documentos",
            description:
              "Tome una foto o suba un archivo de sus facturas y boletas. Crece los lee automáticamente por usted.",
            side: "right" as const,
            align: "start" as const,
          },
        },
        {
          element: "#onboarding-nav-comprobantes",
          popover: {
            title: "Comprobantes — Todos sus documentos",
            description:
              "Vea, busque y organice todas las facturas, boletas y recibos de su empresa en un solo lugar.",
            side: "right" as const,
            align: "start" as const,
          },
        },
        {
          element: "#onboarding-nav-aprobaciones",
          popover: {
            title: "Aprobaciones — Revise y apruebe",
            description:
              "Los documentos que necesitan su visto bueno aparecen aquí. Apruebe o rechace con un solo clic.",
            side: "right" as const,
            align: "start" as const,
          },
        },
        {
          element: "#onboarding-nav-conciliacion",
          popover: {
            title: "Conciliación — Compare con el banco",
            description:
              "Cruce automáticamente sus comprobantes con los movimientos del banco para saber qué está pagado y qué falta.",
            side: "right" as const,
            align: "start" as const,
          },
        },
        {
          element: "#onboarding-nav-flujo-de-caja",
          popover: {
            title: "Flujo de caja — Vea su dinero",
            description:
              "Visualice cuánto dinero entra y sale de su empresa cada semana. Le ayuda a planificar sus pagos con tranquilidad.",
            side: "right" as const,
            align: "start" as const,
          },
        },
        {
          element: "#onboarding-nav-reportes",
          popover: {
            title: "Reportes — Informes de su negocio",
            description:
              "Genere reportes claros sobre ventas, gastos y deudas. Puede exportarlos en PDF o Excel cuando los necesite.",
            side: "right" as const,
            align: "start" as const,
          },
        },
        {
          element: "#onboarding-nav-aprendizaje",
          popover: {
            title: "Aprendizaje — Cursos para usted",
            description:
              "Aprenda sobre facturación, SUNAT y finanzas con cursos cortos y prácticos. Gane medallas al completarlos.",
            side: "right" as const,
            align: "start" as const,
          },
        },
        {
          element: "#onboarding-ask-crece",
          popover: {
            title: "Siempre puede preguntar",
            description:
              "Este botón lo lleva directo al asistente. Si tiene alguna duda en cualquier momento, haga clic aquí.",
            side: "bottom" as const,
            align: "end" as const,
          },
        },
        {
          element: "#onboarding-user-menu",
          popover: {
            title: "Su perfil y configuración",
            description:
              "Haga clic aquí para ver su cuenta, ajustes y para repetir este recorrido cuando lo necesite.",
            side: "top" as const,
            align: "start" as const,
          },
        },
      ],
    });
    d.drive();
  }, []);

  useEffect(() => {
    const seen = localStorage.getItem(TOUR_KEY);
    if (!seen) {
      const timeout = setTimeout(() => {
        startOnboardingTour();
        localStorage.setItem(TOUR_KEY, "true");
      }, 800);
      return () => clearTimeout(timeout);
    }
  }, [startOnboardingTour]);

  return (
    <OnboardingTourContext.Provider value={{ startOnboardingTour }}>
      {children}
    </OnboardingTourContext.Provider>
  );
}
