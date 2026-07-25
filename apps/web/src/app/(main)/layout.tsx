"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { TopBar } from "@/components/top-bar";
import {
  OnboardingTourProvider,
  useOnboardingTour,
} from "@/context/OnboardingTourContext";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !session) {
      router.push("/login");
    }
  }, [session, loading, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ivory)]">
        <p className="text-[var(--olive-mid)]">Cargando...</p>
      </div>
    );
  }

  if (!session) return null;

  return (
    <OnboardingTourProvider>
      <MainLayoutInner>{children}</MainLayoutInner>
    </OnboardingTourProvider>
  );
}

function MainLayoutInner({ children }: { children: React.ReactNode }) {
  const { startOnboardingTour } = useOnboardingTour();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Desktop sidebar — always visible */}
      <div id="onboarding-sidebar" className="hidden shrink-0 md:block">
        <AppSidebar onStartTour={startOnboardingTour} />
      </div>

      {/* Mobile sidebar — overlay */}
      {sidebarOpen && (
        <div className="fixed inset-y-0 left-0 z-50 md:hidden">
          <AppSidebar
            onNavigate={() => setSidebarOpen(false)}
            onStartTour={startOnboardingTour}
          />
        </div>
      )}

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col bg-[var(--ivory)]">
        <TopBar onMenuClick={() => setSidebarOpen(true)} />
        <div className="flex-1 overflow-y-auto p-4 md:p-7">{children}</div>
      </div>
    </div>
  );
}
