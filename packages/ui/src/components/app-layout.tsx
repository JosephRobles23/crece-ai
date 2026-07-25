import { cn } from "../lib/utils";

type AppLayoutProps = {
  sidebar: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

function AppLayout({ sidebar, children, className }: AppLayoutProps) {
  return (
    <div className={cn("flex min-h-screen", className)}>
      {sidebar}
      <div className="flex min-w-0 flex-1 flex-col bg-[var(--ivory)]">
        {children}
      </div>
    </div>
  );
}

type SidebarProps = {
  logo?: React.ReactNode;
  nav?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
};

function Sidebar({ logo, nav, footer, className }: SidebarProps) {
  return (
    <aside
      className={cn(
        "flex h-full w-[248px] shrink-0 flex-col border-r border-[var(--border)] bg-white",
        className,
      )}
    >
      <div style={{ padding: "24px 20px 20px" }}>{logo}</div>
      <nav className="flex-1 overflow-y-auto" style={{ padding: "0 12px" }}>
        {nav}
      </nav>
      <div
        className="border-t border-[var(--border)]"
        style={{ padding: "16px 20px 20px" }}
      >
        {footer}
      </div>
    </aside>
  );
}

export { AppLayout, Sidebar };
export type { AppLayoutProps, SidebarProps };
