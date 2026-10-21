import db from "@/lib/db";
import { Bell, Search, Menu, AlertTriangle, AlertOctagon, ShieldAlert, Info, X, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useLiveData } from "@/lib/LiveDataContext";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { playAlarm } from "@/lib/alertSound";
import { findNavItem } from "./navigation";

const severityIcon = { info: Info, warning: AlertTriangle, critical: AlertOctagon, emergency: ShieldAlert };
const severityColor = { info: "text-primary", warning: "text-warning", critical: "text-critical", emergency: "text-critical" };

function SourceStatus({ connection, fetchStatus, isConnected }) {
  let tone = "neutral";
  let label = "No data source";
  if (isConnected) {
    const name = connection?.sourceName || connection?.sourceId || "Data source";
    if (fetchStatus === "live") { tone = "live"; label = `Live · ${name}`; }
    else if (fetchStatus === "no_sim") { tone = "warning"; label = `${name} · no data`; }
    else if (fetchStatus === "error") { tone = "critical"; label = `${name} · error`; }
    else { label = `${name} · connecting`; }
  }
  const dot = { live: "bg-success", warning: "bg-warning", critical: "bg-critical", neutral: "bg-gray-400" }[tone];
  return (
    <Link
      to="/monitor"
      className="inline-flex h-8 max-w-[14rem] items-center gap-2 rounded-md border border-border bg-white px-2.5 text-xs font-medium text-foreground hover:bg-secondary"
      title="Data source status (opens Live Monitor)"
    >
      <span className={cn("h-2 w-2 flex-shrink-0 rounded-full", dot)} aria-hidden="true" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

export default function TopBar({ onOpenMenu }) {
  const { isConnected, connection, fetchStatus } = useLiveData();
  const navigate = useNavigate();
  const location = useLocation();
  const current = findNavItem(location.pathname);
  const [bellOpen, setBellOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeAlerts, setActiveAlerts] = useState([]);
  const [hasNewAlert, setHasNewAlert] = useState(false);
  const [clearingAlerts, setClearingAlerts] = useState(false);
  const bellRef = useRef(null);

  useEffect(() => {
    let disposed = false;
    db.entities.Alert.filter({ status: "active" }, "-created_date", 50)
      .then((alerts) => { if (!disposed) setActiveAlerts(alerts); })
      .catch(() => {});
    const unsubscribe = db.entities.Alert.subscribe((event) => {
      const record = event.record || event.data;
      if (!record) return;
      if (event.type === "INSERT" || event.type === "create") {
        setActiveAlerts((previous) => previous.some((alert) => alert.id === record.id) ? previous : [record, ...previous]);
        setHasNewAlert(true);
        playAlarm(record.severity);
      } else if (event.type === "UPDATE" || event.type === "update") {
        setActiveAlerts((previous) => previous.map((alert) => alert.id === record.id ? record : alert).filter((alert) => alert.status === "active"));
      } else if (event.type === "DELETE" || event.type === "delete") {
        setActiveAlerts((previous) => previous.filter((alert) => alert.id !== record.id));
      }
    });
    return () => { disposed = true; unsubscribe?.(); };
  }, []);

  useEffect(() => {
    const handleClick = (event) => {
      if (bellRef.current && !bellRef.current.contains(event.target)) setBellOpen(false);
    };
    const handleKey = (event) => { if (event.key === "Escape") setBellOpen(false); };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const handleSearch = (event) => {
    if (event.key === "Enter" && searchQuery.trim()) {
      navigate(`/alerts?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery("");
    }
  };

  const clearAlertMessages = async () => {
    if (!activeAlerts.length || clearingAlerts) return;
    const alertsToClear = activeAlerts;
    setClearingAlerts(true);
    setActiveAlerts([]);
    setHasNewAlert(false);
    try {
      await Promise.all(alertsToClear.map((alert) => db.entities.Alert.delete(alert.id)));
    } catch {
      await Promise.allSettled(alertsToClear.map((alert) => db.entities.Alert.update(alert.id, { status: "resolved", resolved_at: new Date().toISOString() })));
    } finally {
      setClearingAlerts(false);
    }
  };

  const criticalCount = activeAlerts.filter((alert) => alert.severity === "critical" || alert.severity === "emergency").length;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-white/80 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onOpenMenu}
        className="-ml-1 rounded-md p-2 text-gray-700 hover:bg-secondary lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="min-w-0 flex-1">
        {current && (
          <p className="truncate text-sm">
            <span className="hidden text-muted-foreground sm:inline">{current.group} / </span>
            <span className="font-medium text-foreground">{current.item.label}</span>
          </p>
        )}
      </div>

      <div className="relative hidden md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          aria-label="Search alerts"
          placeholder="Search alerts…"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          onKeyDown={handleSearch}
          className="h-8 w-56 bg-white pl-9 text-sm lg:w-64"
        />
      </div>

      <SourceStatus connection={connection} fetchStatus={fetchStatus} isConnected={isConnected} />

      <div className="relative" ref={bellRef}>
        <button
          type="button"
          aria-label={`Active alerts: ${activeAlerts.length}`}
          aria-expanded={bellOpen}
          onClick={() => { setBellOpen((open) => !open); setHasNewAlert(false); }}
          className={cn("relative flex h-8 w-8 items-center justify-center rounded-md border border-border bg-white text-gray-700 hover:bg-secondary", hasNewAlert && "border-warning")}
        >
          <Bell className="h-4 w-4" />
          {activeAlerts.length > 0 && (
            <span className={cn("absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white", criticalCount > 0 ? "bg-critical" : "bg-warning")}>
              {activeAlerts.length > 99 ? "99+" : activeAlerts.length}
            </span>
          )}
        </button>
        {bellOpen && (
          <div className="absolute right-0 top-full z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-border bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm font-semibold text-foreground">Active alerts</span>
              <div className="flex items-center gap-3">
                {activeAlerts.length > 0 && (
                  <button type="button" onClick={clearAlertMessages} disabled={clearingAlerts} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-critical disabled:opacity-50">
                    <Trash2 className="h-3.5 w-3.5" /> Clear
                  </button>
                )}
                <Link to="/alerts" onClick={() => setBellOpen(false)} className="text-xs font-medium text-primary hover:text-primary-hover hover:underline">View all</Link>
                <button type="button" onClick={() => setBellOpen(false)} aria-label="Close alerts">
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {activeAlerts.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">No active alerts</div>
              ) : (
                activeAlerts.slice(0, 10).map((alert) => {
                  const Icon = severityIcon[alert.severity] || AlertTriangle;
                  return (
                    <Link key={alert.id} to="/alerts" onClick={() => setBellOpen(false)} className="flex items-start gap-3 border-b border-border px-4 py-3 last:border-0 hover:bg-secondary">
                      <Icon className={cn("mt-0.5 h-4 w-4 flex-shrink-0", severityColor[alert.severity])} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{alert.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {alert.well_name || "Unassigned well"}
                          {alert.created_date ? ` · ${format(new Date(alert.created_date), "MMM d, HH:mm")}` : ""}
                        </p>
                      </div>
                      <span className={cn("text-[11px] font-semibold uppercase", severityColor[alert.severity])}>{alert.severity}</span>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
