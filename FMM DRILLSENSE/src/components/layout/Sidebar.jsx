import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Activity, ChevronsLeft, ChevronsRight, LogOut, X } from "lucide-react";
import db from "@/lib/db";
import { cn } from "@/lib/utils";
import { NAV_GROUPS, isActivePath } from "./navigation";
import { useIsPlatformAdmin } from "@/lib/platform";

export default function Sidebar({ collapsed = false, onToggleCollapsed, mobileOpen = false, onCloseMobile }) {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const { data: isPlatformAdmin } = useIsPlatformAdmin();
  const groups = NAV_GROUPS.filter((group) => !group.platformAdminOnly || isPlatformAdmin);

  useEffect(() => {
    let disposed = false;
    db.auth.me().then((profile) => { if (!disposed) setUser(profile); }).catch(() => {});
    return () => { disposed = true; };
  }, []);

  const signOut = () => db.auth.logout("/login").catch(() => { window.location.href = "/login"; });

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onCloseMobile}
        className={cn("fixed inset-0 z-40 bg-gray-900/30 transition-opacity lg:hidden", mobileOpen ? "opacity-100" : "pointer-events-none opacity-0")}
      />
      <aside
        aria-label="Main navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border bg-white transition-[transform,width] duration-200 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "lg:w-[72px]" : "lg:w-64"
        )}
      >
        <div className={cn("flex h-14 flex-shrink-0 items-center gap-3 border-b border-border px-4", collapsed && "lg:justify-center lg:px-0")}>
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Activity className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className={cn("min-w-0 leading-tight", collapsed && "lg:hidden")}>
            <p className="truncate text-sm font-semibold text-foreground">FMM DrillSense</p>
            <p className="truncate text-xs text-muted-foreground">Drilling operations</p>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="ml-auto rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4">
          {groups.map((group, groupIndex) => (
            <div key={group.label} className={cn(groupIndex > 0 && "mt-5")}>
              <p className={cn("mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground", collapsed && "lg:sr-only")}>
                {group.label}
              </p>
              {collapsed && groupIndex > 0 && <div className="mx-3 mb-2 hidden border-t border-border lg:block" aria-hidden="true" />}
              <ul className="space-y-0.5">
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
                          "relative flex h-9 items-center gap-3 rounded-md px-3 text-sm transition-colors",
                          collapsed && "lg:justify-center lg:px-0",
                          active
                            ? "bg-accent font-medium text-accent-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-r before:bg-primary"
                            : "text-gray-700 hover:bg-secondary hover:text-foreground"
                        )}
                      >
                        <Icon className={cn("h-[18px] w-[18px] flex-shrink-0", active ? "text-primary" : "text-gray-500")} aria-hidden="true" />
                        <span className={cn("truncate", collapsed && "lg:sr-only")}>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="flex-shrink-0 border-t border-border p-3">
          {user && (
            <div className={cn("mb-2 min-w-0 px-3", collapsed && "lg:hidden")}>
              <p className="truncate text-sm font-medium text-foreground">{user.full_name || user.email}</p>
              <p className="truncate text-xs text-muted-foreground">{user.role === "admin" ? "Administrator" : "Engineer"} · {user.email}</p>
            </div>
          )}
          <div className={cn("flex items-center gap-1", collapsed && "lg:flex-col")}>
            <button
              type="button"
              onClick={signOut}
              title="Sign out"
              className={cn("flex h-9 flex-1 items-center gap-2 rounded-md px-3 text-sm text-gray-700 hover:bg-secondary hover:text-foreground", collapsed && "lg:w-full lg:flex-none lg:justify-center lg:px-0")}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className={cn(collapsed && "lg:sr-only")}>Sign out</span>
            </button>
            <button
              type="button"
              onClick={onToggleCollapsed}
              className="hidden h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground lg:flex"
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
