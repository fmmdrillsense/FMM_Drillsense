import { LayoutDashboard, Drill, MonitorDot, AlertTriangle, ShieldAlert, ShieldCheck, BarChart3, History, Gauge, GitBranch, Bot, BookOpen, Settings, Landmark, Building2 } from "lucide-react";

export const NAV_GROUPS = [
  { label: "Operations", items: [{ label: "Command Center", icon: LayoutDashboard, path: "/" }, { label: "Wells", icon: Drill, path: "/wells" }, { label: "Live Monitor", icon: MonitorDot, path: "/monitor" }] },
  { label: "Safety & Risk", items: [{ label: "Alerts", icon: AlertTriangle, path: "/alerts" }, { label: "AI Risk Center", icon: ShieldAlert, path: "/risk" }, { label: "Well Control", icon: ShieldCheck, path: "/well-control" }] },
  { label: "Engineering & Analysis", items: [{ label: "Analytics", icon: BarChart3, path: "/analytics" }, { label: "Historical Analysis", icon: History, path: "/historical" }, { label: "Optimization", icon: Gauge, path: "/optimization" }, { label: "Decision Simulator", icon: GitBranch, path: "/simulator" }] },
  { label: "AI & Support", items: [{ label: "AI Copilot", icon: Bot, path: "/copilot" }, { label: "Platform Guide", icon: BookOpen, path: "/guide" }] },
  { label: "Administration", items: [{ label: "Organization", icon: Building2, path: "/organization" }, { label: "Settings", icon: Settings, path: "/settings" }, { label: "Platform Admin", icon: Landmark, path: "/admin" }] },
];
export const isActivePath = (pathname, path) => path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);
export function findNavItem(pathname) { for (const group of NAV_GROUPS) { const item = group.items.find((entry) => isActivePath(pathname, entry.path)); if (item) return { group: group.label, item }; } return null; }
