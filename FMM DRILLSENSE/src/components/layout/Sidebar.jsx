import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Drill,
  AlertTriangle,
  BrainCircuit,
  Settings,
  Zap,
  ChevronLeft,
  ChevronRight,
  Activity,
  MonitorDot,
  ShieldAlert,
  History,
  MessageSquareDot,
  ShieldCheck,
  BookOpen
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/" },
  { label: "Wells", icon: Drill, path: "/wells" },
  { label: "Live Monitor", icon: MonitorDot, path: "/monitor" },
  { label: "Alerts", icon: AlertTriangle, path: "/alerts" },
  { label: "AI Risk Center", icon: ShieldAlert, path: "/risk" },
  { label: "Well Control", icon: ShieldCheck, path: "/well-control" },
  { label: "AI Analytics", icon: BrainCircuit, path: "/analytics" },
  { label: "Optimization", icon: Zap, path: "/optimization" },
  { label: "Historical", icon: History, path: "/historical" },
  { label: "AI Copilot", icon: MessageSquareDot, path: "/copilot" },
  { label: "Platform Guide", icon: BookOpen, path: "/guide" },
  { label: "Settings", icon: Settings, path: "/settings" },
];

export default function Sidebar() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 h-screen bg-sidebar border-r border-sidebar-border flex flex-col z-50 transition-all duration-300",
        collapsed ? "w-[68px]" : "w-[240px]"
      )}
    >
      {/* Logo */}
      <div className="h-16 flex items-center px-4 border-b border-sidebar-border flex-shrink-0">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
            <Activity className="w-4 h-4 text-primary" />
          </div>
          {!collapsed && (
            <div className="flex flex-col">
              <span className="text-sm font-bold text-foreground tracking-tight">DrillSense</span>
              <span className="text-[10px] text-sidebar-foreground/60 font-mono uppercase tracking-widest">AI Surveillance</span>
            </div>
          )}
        </div>
      </div>

      {/* Navigation — scrollable */}
      <nav className="flex-1 py-3 px-2.5 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 group",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-secondary"
              )}
            >
              <item.icon className={cn("w-[17px] h-[17px] flex-shrink-0", isActive ? "text-primary" : "opacity-80")} />
              {!collapsed && <span className="text-[13px]">{item.label}</span>}
              {isActive && !collapsed && (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <div className="p-2.5 border-t border-sidebar-border flex-shrink-0">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full flex items-center justify-center py-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );
}