const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useQuery } from "@tanstack/react-query";

import KpiCard from "@/components/dashboard/KpiCard";
import WellStatusCard from "@/components/dashboard/WellStatusCard";
import AlertsFeed from "@/components/dashboard/AlertsFeed";
import DrillingChart from "@/components/dashboard/DrillingChart";
import { useLiveData } from "@/lib/LiveDataContext";
import { Link } from "react-router-dom";
import {
  Drill,
  Gauge,
  AlertTriangle,
  TrendingUp,
  Activity,
  Thermometer,
  Plug,
} from "lucide-react";

export default function Dashboard() {
  const { isConnected, isLive, liveData } = useLiveData();

  const { data: wells = [] } = useQuery({
    queryKey: ["wells"],
    queryFn: () => db.entities.Well.list("-created_date", 50),
    initialData: [],
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ["alerts-active"],
    queryFn: () => db.entities.Alert.filter({ status: "active" }, "-created_date", 20),
    initialData: [],
  });

  const activeWells = wells.filter((w) => w.status === "drilling" || w.status === "tripping");
  const criticalAlerts = alerts.filter((a) => a.severity === "critical" || a.severity === "emergency");

  if (!isConnected) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Command Center</h1>
          <p className="text-sm text-muted-foreground mt-1">Real-time drilling surveillance overview</p>
        </div>
        <div className="flex flex-col items-center justify-center py-32 text-center">
          <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-5">
            <Plug className="w-8 h-8 text-muted-foreground" />
          </div>
          <h2 className="text-lg font-semibold text-foreground mb-2">No Data Source Connected</h2>
          <p className="text-sm text-muted-foreground max-w-sm mb-6">
            Connect a live drilling data source to start monitoring. All KPIs, charts, and alerts will populate automatically once connected.
          </p>
          <Link
            to="/monitor"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <Plug className="w-4 h-4" /> Connect Data Source
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight">Command Center</h1>
        <p className="text-sm text-muted-foreground mt-1">Real-time drilling surveillance overview</p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard
          title="Active Wells"
          value={activeWells.length}
          icon={Drill}
          trend={1}
          trendLabel={`${wells.length} total`}
          variant="primary"
        />
        <KpiCard
          title="Avg ROP"
          value={liveData?.rop != null ? liveData.rop.toFixed(1) : "—"}
          unit="ft/hr"
          icon={TrendingUp}
          variant="success"
        />
        <KpiCard
          title="Active Alerts"
          value={alerts.length}
          icon={AlertTriangle}
          trend={criticalAlerts.length > 0 ? -1 : 0}
          trendLabel={`${criticalAlerts.length} critical`}
          variant={criticalAlerts.length > 0 ? "critical" : "default"}
        />
        <KpiCard
          title="Avg SPP"
          value={liveData?.spp != null ? liveData.spp.toFixed(0) : "—"}
          unit="PSI"
          icon={Gauge}
          trend={0}
          trendLabel="Live"
        />
        <KpiCard
          title="ECD"
          value={liveData?.ecd != null ? liveData.ecd.toFixed(1) : "—"}
          unit="ppg"
          icon={Activity}
        />
        <KpiCard
          title="Gas Units"
          value={liveData?.gas != null ? liveData.gas.toFixed(0) : "—"}
          unit="units"
          icon={Thermometer}
        />
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Charts area */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-xl border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4">Drilling Parameters — 24hr Trend</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <DrillingChart dataKey="rop" title="Rate of Penetration" color="hsl(210, 100%, 56%)" unit="ft/hr" />
              <DrillingChart dataKey="spp" title="Standpipe Pressure" color="hsl(160, 84%, 44%)" unit="PSI" />
            </div>
          </div>

          {/* Well status grid */}
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-foreground">Well Status Overview</h2>
              <span className="text-xs text-muted-foreground">{wells.length} wells</span>
            </div>
            {wells.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {wells.slice(0, 6).map((well) => (
                  <WellStatusCard key={well.id} well={well} />
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Drill className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">No wells configured yet</p>
                <p className="text-xs mt-1">Add wells to start monitoring</p>
              </div>
            )}
          </div>
        </div>

        {/* Alerts sidebar */}
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-foreground">Live Alerts</h2>
              <span className="text-xs font-mono text-critical">{alerts.length} active</span>
            </div>
            <AlertsFeed alerts={alerts} maxItems={8} />
          </div>

          {/* Quick Stats */}
          <div className="rounded-xl border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4">AI Health Score</h2>
            {isLive ? (
              <>
                <div className="flex items-center justify-center py-6">
                  <div className="relative w-32 h-32">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="42" fill="none" stroke="hsl(222, 30%, 14%)" strokeWidth="8" />
                      <circle cx="50" cy="50" r="42" fill="none" stroke="hsl(160, 84%, 44%)" strokeWidth="8"
                        strokeLinecap="round" strokeDasharray={`${(criticalAlerts.length === 0 ? 92 : 65) * 2.64} ${100 * 2.64}`} />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-3xl font-bold font-mono text-success">{criticalAlerts.length === 0 ? "92" : "65"}</span>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Score</span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  <div className="text-center">
                    <span className="text-xs text-muted-foreground block">Anomalies</span>
                    <span className="text-sm font-bold font-mono text-foreground">{criticalAlerts.length}</span>
                  </div>
                  <div className="text-center">
                    <span className="text-xs text-muted-foreground block">Alerts</span>
                    <span className="text-sm font-bold font-mono text-foreground">{alerts.length}</span>
                  </div>
                  <div className="text-center">
                    <span className="text-xs text-muted-foreground block">Status</span>
                    <span className="text-sm font-bold font-mono text-success">LIVE</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Activity className="w-8 h-8 text-muted-foreground/30 mb-2" />
                <p className="text-xs text-muted-foreground">Awaiting live data stream</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}