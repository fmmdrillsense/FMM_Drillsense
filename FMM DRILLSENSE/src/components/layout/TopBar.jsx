const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { Bell, Search, Radio, WifiOff, AlertTriangle, AlertOctagon, ShieldAlert, Info, X, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { useLiveData } from "@/lib/LiveDataContext";
import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { playAlarm } from "@/lib/alertSound";


const severityIcon = { info: Info, warning: AlertTriangle, critical: AlertOctagon, emergency: ShieldAlert };
const severityColor = { info: "text-primary", warning: "text-warning", critical: "text-critical", emergency: "text-critical" };

export default function TopBar() {
  const { isLive, isConnected, connection } = useLiveData();
  const navigate = useNavigate();
  const [bellOpen, setBellOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeAlerts, setActiveAlerts] = useState([]);
  const [hasNewAlert, setHasNewAlert] = useState(false);
  const [clearingAlerts, setClearingAlerts] = useState(false);
  const seenCountRef = useRef(0);
  const bellRef = useRef(null);

  // Load initial active alerts then subscribe for real-time updates
  useEffect(() => {
    db.entities.Alert.filter({ status: "active" }, "-created_date", 50)
      .then(alerts => {
        setActiveAlerts(alerts);
        seenCountRef.current = alerts.length;
      })
      .catch(() => {});

    const unsub = db.entities.Alert.subscribe((event) => {
      const rec = event.record || event.data;
      if (!rec) return;
      if (event.type === "INSERT" || event.type === "create") {
        setActiveAlerts(prev => {
          if (prev.some(a => a.id === rec.id)) return prev;
          return [rec, ...prev];
        });
        setHasNewAlert(true);
        playAlarm(rec.severity);
        // Update tab title to draw attention
        try {
          const base = document.title.replace(/^\(\d+\)\s*/, "");
          document.title = `(!) ${base}`;
          setTimeout(() => { document.title = base; }, 5000);
        } catch {}
      } else if (event.type === "UPDATE" || event.type === "update") {
        setActiveAlerts(prev => prev.map(a => a.id === rec.id ? rec : a).filter(a => a.status === "active"));
      } else if (event.type === "DELETE" || event.type === "delete") {
        setActiveAlerts(prev => prev.filter(a => a.id !== rec.id));
      }
    });

    return unsub;
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSearch = (e) => {
    if (e.key === "Enter" && searchQuery.trim()) {
      navigate(`/alerts?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery("");
    }
  };

  const clearAlertMessages = async () => {
    const toDelete = activeAlerts;
    if (toDelete.length === 0 || clearingAlerts) return;
    setClearingAlerts(true);
    setActiveAlerts([]);
    setHasNewAlert(false);
    try {
      await Promise.all(toDelete.map((alert) => db.entities.Alert.delete(alert.id)));
    } catch {
      await Promise.allSettled(toDelete.map((alert) => db.entities.Alert.update(alert.id, { status: "resolved", resolved_at: new Date().toISOString() })));
    } finally {
      setClearingAlerts(false);
    }
  };

  const criticalCount = activeAlerts.filter(a => a.severity === "critical" || a.severity === "emergency").length;

  return (
    <header className="h-16 border-b border-border bg-card/50 backdrop-blur-xl flex items-center justify-between px-6 sticky top-0 z-40">
      <div className="flex items-center gap-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search wells, alerts... (Enter)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearch}
            className="w-72 pl-9 bg-secondary/50 border-border/50 h-9 text-sm"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Live indicator — only green when real data is flowing */}
        {isLive ? (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-success/10 border border-success/20">
            <Radio className="w-3 h-3 text-success animate-pulse" />
            <span className="text-xs font-medium text-success">{connection?.sourceName}</span>
          </div>
        ) : isConnected ? (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-warning/10 border border-warning/20">
            <Radio className="w-3 h-3 text-warning" />
            <span className="text-xs font-medium text-warning">NO SIM</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted border border-border">
            <WifiOff className="w-3 h-3 text-muted-foreground" />
            <span className="text-xs font-medium text-muted-foreground">OFFLINE</span>
          </div>
        )}

        {/* Alert bell */}
        <div className="relative" ref={bellRef}>
          <Button
            variant="ghost" size="icon" className="relative h-9 w-9"
            onClick={() => { setBellOpen(!bellOpen); setHasNewAlert(false); }}
          >
            <Bell className={cn("w-4 h-4 transition-colors", bellOpen || hasNewAlert ? "text-foreground" : "text-muted-foreground", hasNewAlert && "animate-bounce")} />
            {/* New-alert pulse ring */}
            {hasNewAlert && (
              <span className="absolute inset-0 rounded-full border-2 border-warning animate-ping opacity-60 pointer-events-none" />
            )}
            {activeAlerts.length > 0 && (
              <span className={cn(
                "absolute -top-0.5 -right-0.5 min-w-4 h-4 px-0.5 rounded-full text-[10px] font-bold text-white flex items-center justify-center",
                criticalCount > 0 ? "bg-critical" : "bg-warning"
              )}>
                {activeAlerts.length > 99 ? "99+" : activeAlerts.length}
              </span>
            )}
          </Button>

          {bellOpen && (
            <div className="absolute right-0 top-full mt-2 w-96 rounded-xl border border-border bg-card shadow-xl z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-secondary/30">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">Active Alerts</span>
                  {activeAlerts.length > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-warning/20 text-warning">{activeAlerts.length}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {activeAlerts.length > 0 && (
                    <button
                      type="button"
                      onClick={clearAlertMessages}
                      disabled={clearingAlerts}
                      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-critical disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Clear
                    </button>
                  )}
                  <Link to="/alerts" onClick={() => setBellOpen(false)} className="text-xs text-primary hover:underline">View all</Link>
                  <button onClick={() => setBellOpen(false)}><X className="w-4 h-4 text-muted-foreground" /></button>
                </div>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {activeAlerts.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">No active alerts</div>
                ) : (
                  activeAlerts.slice(0, 10).map(alert => {
                    const Icon = severityIcon[alert.severity] || AlertTriangle;
                    return (
                      <Link
                        key={alert.id}
                        to="/alerts"
                        onClick={() => setBellOpen(false)}
                        className="flex items-start gap-3 px-4 py-3 border-b border-border/50 hover:bg-secondary/40 transition-colors last:border-0"
                      >
                        <Icon className={cn("w-4 h-4 mt-0.5 flex-shrink-0", severityColor[alert.severity])} />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-foreground truncate">{alert.title}</p>
                          <p className="text-[11px] text-muted-foreground">{alert.well_name} · {format(new Date(alert.created_date), "MMM d, HH:mm")}</p>
                        </div>
                        <span className={cn("text-[10px] font-bold uppercase", severityColor[alert.severity])}>{alert.severity}</span>
                      </Link>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}