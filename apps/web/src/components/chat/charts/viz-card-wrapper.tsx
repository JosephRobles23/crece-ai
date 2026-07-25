import type { ReactNode } from "react";

export function VizCardWrapper({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="my-2 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">{title}</p>
      {children}
    </div>
  );
}
