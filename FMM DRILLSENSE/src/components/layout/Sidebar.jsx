import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, ChevronsLeft, ChevronsRight, LogOut, ShieldCheck, X } from "lucide-react";
import { useIsPlatformAdmin } from "@/lib/platform";
import db from "@/lib/db";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { BrandGlyph } from "@/components/home/BrandMark";
import { NAV_GROUPS, isActivePath } from "./navigation";

const INITIAL_GROUPS = { Operations: true, "Safety & Risk": true, "Engineering & Analysis": false, "AI & Support": false, Company: false };

export default function Sidebar({ collapsed = false, onToggleCollapsed, mobileOpen = false, onCloseMobile }) {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [jobRole, setJobRole] = useState("");
  const [expanded, setExpanded] = useState(INITIAL_GROUPS);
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

  useEffect(() => {
    const activeGroup = NAV_GROUPS.find((group) => group.items.some((item) => isActivePath(location.pathname, item.path)));
    if (activeGroup) setExpanded((previous) => ({ ...previous, [activeGroup.label]: true }));
  }, [location.pathname]);

  const signOut = () => db.auth.logout("/login").catch(() => { window.location.href = "/login"; });
  const initials = (user?.full_name || user?.email || "?").split(/[\\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");

  return (
    <>
      <button type="button" aria-label="Close navigation" onClick={onCloseMobile} className={cn("fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-[2px] transition-opacity lg:hidden", mobileOpen ? "opacity-100" : "pointer-events-none opacity-0")} />
      <aside aria-label="Main navigation" className={cn(
        "fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col border-r border-slate-800 bg-[#0b1d30] text-slate-100 transition-[transform,width] duration-200 lg:translate-x-0",
        mobileOpen ? "translate-x-0" : "-translate-x-full",
        collapsed ? "lg:w-[76px]" : "lg:w-[264px]"
      )}>
        <div className={cn("flex h-[76px] flex-shrink-0 items-center gap-3 border-b border-white/[0.08] px-5", collapsed && "lg:justify-center lg:px-0")}>
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-white/[0.08] ring-1 ring-white/10"><BrandGlyph className="h-6 w-6 text-[#55c7d8]" /></span>
          <div className={cn("min-w-0 leading-none", collapsed && "lg:hidden")}>
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">FMM</p>
            <p className="mt-1.5 truncate text-[16px] font-semibold tracking-tight text-white">DrillSense</p>
            <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-slate-500">Operations platform</p>
          </div>
          <button type="button" onClick={onCloseMobile} className="ml-auto rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden" aria-label="Close navigation"><X className="h-4 w-4" /></button>
        </div>

        <nav aria-label="Primary" className="sea-scroll min-h-0 flex-1 overflow-y-auto px-3 py-5">
          {isPlatformAdmin && <Link to="/admin" title={collapsed ? "Admin platform" : undefined} onClick={onCloseMobile} className={cn("mb-4 flex h-10 items-center gap-3 rounded-lg border border-[#55c7d8]/20 bg-[#55c7d8]/10 px-3 text-[13px] font-semibold text-[#8fe2eb] hover:bg-[#55c7d8]/15", collapsed && "lg:justify-center lg:px-0")}><ShieldCheck className="h-[17px] w-[17px] flex-shrink-0" /><span className={cn(collapsed && "lg:sr-only")}>Admin platform</span></Link>}
          <p className={cn("mb-3 px-3 text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-500", collapsed && "lg:sr-only")}>Workspace</p>
          {groups.map((group) => {
            const open = !!expanded[group.label];
            const groupActive = group.items.some((item) => isActivePath(location.pathname, item.path));
            return <section key={group.label} className="mb-2">
              <button type="button" aria-expanded={open} onClick={() => setExpanded((previous) => ({ ...previous, [group.label]: !previous[group.label] }))} title={collapsed ? group.label : undefined} className={cn("flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors hover:bg-white/[0.05]", groupActive ? "text-slate-200" : "text-slate-500", collapsed && "lg:justify-center lg:px-0")}>
                <span className={cn("h-1.5 w-1.5 flex-shrink-0 rounded-full", groupActive ? "bg-[#55c7d8]" : "bg-slate-700")} />
                <span className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>{group.label}</span>
                <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open ? "rotate-0" : "-rotate-90", collapsed && "lg:hidden")} />
              </button>
              {(open || collapsed) && <ul className={cn("mt-1 space-y-0.5", collapsed && "lg:block")}>
                {group.items.map((item) => {
                  const active = isActivePath(location.pathname, item.path);
                  const Icon = item.icon;
                  return <li key={item.path}><Link to={item.path} onClick={onCloseMobile} title={collapsed ? item.label : undefined} aria-current={active ? "page" : undefined} className={cn(
                    "group relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-[12.5px] transition-colors",
                    collapsed && "lg:justify-center lg:px-0",
                    active ? "bg-white/[0.10] font-semibold text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)]" : "text-slate-400 hover:bg-white/[0.055] hover:text-slate-100"
                  )}>
                    {active && <span className="absolute inset-y-2 left-0 w-[2px] rounded-r bg-[#55c7d8]" />}
                    <Icon className={cn("h-[16px] w-[16px] flex-shrink-0", active ? "text-[#65d0df]" : "text-slate-500 group-hover:text-slate-200")} />
                    <span className={cn("truncate", collapsed && "lg:sr-only")}>{item.label}</span>
                  </Link></li>;
                })}
              </ul>}
              {collapsed && <div className="hidden border-b border-white/[0.07] pb-2 lg:block" />}
            </section>;
          })}
        </nav>

        <div className="flex-shrink-0 border-t border-white/[0.08] p-3">
          {user && <div className={cn("mb-2 flex items-center gap-3 rounded-xl bg-white/[0.045] p-2.5", collapsed && "lg:justify-center lg:bg-transparent lg:p-0")}>
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-[#16445a] text-[11px] font-bold text-[#9be4eb] ring-1 ring-white/10">{initials}</span>
            <div className={cn("min-w-0", collapsed && "lg:hidden")}><p className="truncate text-[12px] font-semibold text-slate-100">{user.full_name || user.email}</p><p className="mt-0.5 truncate text-[10px] text-slate-500">{jobRole || (isCompanyAdmin ? "Company administrator" : "Engineer")}</p></div>
          </div>}
          <div className={cn("flex items-center gap-1", collapsed && "lg:flex-col")}>
            <button type="button" onClick={signOut} title="Sign out" className={cn("flex h-9 flex-1 items-center gap-2 rounded-lg px-3 text-[12px] text-slate-400 hover:bg-white/[0.06] hover:text-white", collapsed && "lg:w-full lg:flex-none lg:justify-center lg:px-0")}><LogOut className="h-4 w-4" /><span className={cn(collapsed && "lg:sr-only")}>Sign out</span></button>
            <button type="button" onClick={onToggleCollapsed} className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-white/[0.06] hover:text-white lg:flex" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}</button>
          </div>
        </div>
      </aside>
    </>
  );
}
