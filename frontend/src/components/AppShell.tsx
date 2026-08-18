import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { NAV } from "./nav";

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <NavLink to="/" onClick={onClick} className="flex items-center gap-2">
      <span className="text-[17px] text-accent">&#9670;</span>
      <span className="text-[15px] font-semibold text-text">LLM Studio</span>
    </NavLink>
  );
}

function NavItem({
  path,
  label,
  Icon,
  active,
  onClick,
}: {
  path: string;
  label: string;
  Icon: React.ComponentType<{ size?: number; className?: string }>;
  active: boolean;
  onClick?: () => void;
}) {
  return (
    <NavLink
      to={path}
      onClick={onClick}
      className={`mb-0.5 flex items-center gap-3 rounded-[9px] px-2.5 py-2.5 text-left transition-colors ${
        active ? "bg-accent-dim" : "hover:bg-white/[0.03]"
      }`}
    >
      <Icon size={16} className={active ? "text-accent" : "text-text-secondary"} />
      <span className={`text-sm ${active ? "font-medium text-text" : "text-text-secondary"}`}>{label}</span>
    </NavLink>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen bg-bg">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-subtle bg-bg px-[18px] py-3.5 md:hidden">
        <button onClick={() => setDrawer(true)} aria-label="Open menu">
          <Menu size={22} className="text-text" />
        </button>
        <Brand />
        <div className="w-[22px]" />
      </div>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setDrawer(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-[260px] flex-col border-r border-subtle bg-card p-5"
          >
            <div className="mb-8 flex items-center justify-between">
              <Brand onClick={() => setDrawer(false)} />
              <button onClick={() => setDrawer(false)} aria-label="Close menu">
                <X size={18} className="text-muted" />
              </button>
            </div>
            <div className="mb-3.5 pl-1 text-[11px] tracking-wider text-muted">WORKSPACE</div>
            {NAV.map((n) => (
              <NavItem
                key={n.path}
                path={n.path}
                label={n.label}
                Icon={n.icon}
                active={location.pathname === n.path}
                onClick={() => setDrawer(false)}
              />
            ))}
          </div>
        </div>
      )}

      <div className="flex">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col border-r border-subtle p-4 md:flex">
          <div className="mb-9 px-2">
            <Brand />
          </div>
          <div className="mb-3 px-2 text-[11px] tracking-wider text-muted">WORKSPACE</div>
          {NAV.map((n) => (
            <NavItem
              key={n.path}
              path={n.path}
              label={n.label}
              Icon={n.icon}
              active={location.pathname === n.path}
            />
          ))}
        </aside>

        <main className="min-w-0 flex-1 px-5 py-9 md:px-10 md:py-12">
          <div className="mx-auto max-w-[1100px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
