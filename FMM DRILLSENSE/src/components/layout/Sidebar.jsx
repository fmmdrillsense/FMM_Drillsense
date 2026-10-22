import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronsLeft, ChevronsRight, LogOut, ShieldCheck, X } from "lucide-react";
import { useIsPlatformAdmin } from "@/lib/platform";
import db from "@/lib/db";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { BrandGlyph } from "@/components/home/BrandMark";
import { NAV_GROUPS, isActivePath } from "./navigation";

// Deep-sea navigation rail for company workspaces. The admin platform has its own layout and never shows here.
export default function Sidebar({ collapsed = false, onToggleCollapsed, mobileOpen = false, onCloseMobile }) {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [jobRole, setJobRole] = useState("");
  const { data: isPlatformAdmin } = useIsPlatformAdmin();
  const isCompanyAdmin = user?.role === "admin";
  const groups = NAV_GROUPS
    .map((group) => ({ ...group, items: group.items.filter((item) => !item.companyAdminOnly || isCompanyAdmin) }))
    .filter((group) => group.items.length > 0);

  useEffect(() => {
    let disposed = false;
    db.auth.me().then((profile) => { if (!disposed) setUser(profile); }).catch(() => {});
    supabase.auth.getUser().then(({ data }) => { if (!disposed) setJobRole(data?.user?.user_metadata?.job_role || ""); }).catch(() => {});
    return () => { disposed = true; };
  }, []);

  const signOut = () => db.auth.logout("/login").catch(() => { window.location.href = "/login"; });
  const initials = (user?.full_name || user?.email || "?").split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onCloseMobile}
        className={cn("fixed inset-0 z-40 bg-sea-ink/60 backdrop-blur-sm transition-opacity lg:hidden", mobileOpen ? "opacity-100" : "pointer-events-none opacity-0")}
      />
      <aside
        aria-label="Main navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-white/10 text-white transition-[transform,width] duration-200 lg:translate-x-0",
          "bg-[radial-gradient(420px_240px_at_0%_0%,rgba(43,212,245,0.14),transparent_70%),linear-gradient(180deg,#061a2e_0%,#08263f_55%,#0a3252_100%)]",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "lg:w-[76px]" : "lg:w-64"
        )}
      >
        <div className={cn("flex h-16 flex-shrink-0 items-center gap-3 border-b border-white/10 px-5", collapsed && "lg:justify-center lg:px-0")}>
          <BrandGlyph className="h-8 w-8 flex-shrink-0 text-white" />
          <div className={cn("min-w-0 leading-none", collapsed && "lg:hidden")}>
            <p className="font-mono text-[10px] tracking-[0.3em] text-white/50">FMM</p>
            <p className="mt-1 truncate text-[17px] font-semibold tracking-tight">DrillSense</p>
          </div>
          <button type="button" onClick={onCloseMobile} className="ml-auto rounded-md p-2 text-white/70 hover:bg-white/10 hover:text-white lg:hidden" aria-label="Close navigation">
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Primary" className="sea-scroll flex-1 overflow-y-auto px-3 py-5">
          {isPlatformAdmin && (
            <Link to="/admin" title={collapsed ? "Admin platform" : undefined} className={cn("mb-5 flex h-10 items-center gap-3 rounded-lg border border-sea-glow/30 bg-sea-glow/10 px-3 text-[13.5px] font-medium text-sea-glow hover:bg-sea-glow/20", collapsed && "lg:justify-center lg:px-0")}>
              <ShieldCheck className="h-[18px] w-[18px] flex-shrink-0" aria-hidden="true" />
              <span className={cn(collapsed && "lg:sr-only")}>Admin platform</span>
            </Link>
          )}
          {groups.map((group, groupIndex) => (
            <div key={group.label} className={cn(groupIndex > 0 && "mt-6")}>
              <p className={cn("mb-2 px-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/40", collapsed && "lg:sr-only")}>{group.label}</p>
              {collapsed && groupIndex > 0 && <div className="mx-3 mb-3 hidden border-t border-white/10 lg:block" aria-hidden="true" />}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const active = isActivePath(location.pathname, item.path);
                  const Icon = item.icon;
                  return (
                    <li key={item.path}>
                      <Link
                        to={item.path}
                        title={collapsed ? item.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-[13.5px] transition-all duration-150",
                          collapsed && "lg:justify-center lg:px-0",
                          active
                            ? "bg-white/[0.09] font-medium text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
                            : "text-white/65 hover:bg-white/[0.06] hover:text-white"
                        )}
                      >
                        {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-sea-glow shadow-[0_0_12px_2px_rgba(43,212,245,0.7)]" aria-hidden="true" />}
                        <Icon className={cn("h-[18px] w-[18px] flex-shrink-0 transition-colors", active ? "text-sea-glow" : "text-white/50 group-hover:text-white/90")} aria-hidden="true" />
                        <span className={cn("truncate", collapsed && "lg:sr-only")}>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="flex-shrink-0 border-t border-white/10 p-3">
          {user && (
            <div className={cn("mb-2 flex items-center gap-3 rounded-lg bg-white/[0.05] p-2.5", collapsed && "lg:justify-center lg:bg-transparent lg:p-0")}>
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sea-glow to-[#1d8fb5] text-xs font-bold text-sea-ink" aria-hidden="true">{initials}</span>
              <div className={cn("min-w-0", collapsed && "lg:hidden")}>
                <p className="truncate text-[13px] font-medium">{user.full_name || user.email}</p>
                <p className="truncate text-[11px] text-white/50">{jobRole || (isCompanyAdmin ? "Company account" : "Engineer")}</p>
              </div>
            </div>
          )}
          <div className={cn("flex items-center gap-1", collapsed && "lg:flex-col")}>
            <button
              type="button"
              onClick={signOut}
              title="Sign out"
              className={cn("flex h-9 flex-1 items-center gap-2 rounded-lg px-3 text-[13px] text-white/65 hover:bg-white/[0.07] hover:text-white", collapsed && "lg:w-full lg:flex-none lg:justify-center lg:px-0")}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className={cn(collapsed && "lg:sr-only")}>Sign out</span>
            </button>
            <button
              type="button"
              onClick={onToggleCollapsed}
              className="hidden h-9 w-9 items-center justify-center rounded-lg text-white/50 hover:bg-white/[0.07] hover:text-white lg:flex"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
