import db from "@/lib/db";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Drill,
  GitBranch,
  History,
  MonitorDot,
  Plug,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import KpiCard from "@/components/dashboard/KpiCard";
import AlertsFeed from "@/components/dashboard/AlertsFeed";
import DrillingChart from "@/components/dashboard/DrillingChart";
import { WELL_STATUS, RISK_STYLE } from "@/lib/operationalStatus";
import { useLiveData } from "@/lib/LiveDataContext";
import { CHART_COLORS, formatAge, formatNumber } from "@/lib/chartTheme";
import { cn } from "@/lib/utils";

const STALE_AFTER_MS = 15000;

// Units below are those produced by the OpenLab mapping in LiveDataContext.
// Other connectors return normalised values whose units are reported by the source.
const LIVE_KPIS = [
  { key: "bitDepth", title: "Bit depth", unit: "m", digits: 1 },
  { key: "holeDepth", title: "Hole depth", unit: "m", digits: 1 },
  { key: "rop", title: "Rate of penetration", unit: "m/h", digits: 1 },
  { key: "wob", title: "Weight on bit", unit: "kN", digits: 1 },
  { key: "rpm", title: "Surface RPM", unit: "rpm", digits: 0 },
  { key: "torque", title: "Surface torque", unit: "kN·m", digits: 2 },
  { key: "spp", title: "Standpipe pressure", unit: "bar", digits: 1 },
  { key: "ecd", title: "Downhole ECD", unit: "SG", digits: 3 },
  { key: "flowIn", title: "Flow in", unit: "L/min", digits: 0 },
  { key: "flowOut", title: "Flow out", unit: "L/min", digits: 0 },
  { key: "pitVol", title: "Active pit volume", unit: "m³", digits: 2 },
  { key: "hookLoad", title: "Hook load", unit: "kN", digits: 1 },
];

const SHORTCUTS = [
  { label: "Live Monitor", description: "Multi-parameter live graphs", path: "/monitor", icon: MonitorDot },
  { label: "Alerts", description: "Acknowledge and resolve", path: "/alerts", icon: AlertTriangle },
  { label: "Well Control", description: "Kick detection and response", path: "/well-control", icon: ShieldCheck },
  { label: "AI Risk Center", description: "Model risk assessments", path: "/risk", icon: ShieldAlert },
  { label: "Decision Simulator", description: "Compare options before acting", path: "/simulator", icon: GitBranch },
  { label: "Historical Analysis", description: "Recorded drilling data", path: "/historical", icon: History },
];

const STATUS_COPY = {
  live: { label: "Receiving data", dot: "bg-success" },
  fetching: { label: "Connecting", dot: "bg-gray-400" },
  no_sim: { label: "Connected, no measurements", dot: "bg-warning" },
  error: { label: "Source error", dot: "bg-critical" },
  idle: { label: "Idle", dot: "bg-gray-400" },
};

function useNow(intervalMs = 5000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function DataSourceStatus({ isConnected, connection, fetchStatus, fetchError, lastSampleAt, sampleCount, stale, now }) {
  if (!isConnected) {
    return (
      <div className="sea-tile flex w-full flex-col gap-3 p-4 sm:w-auto sm:min-w-[320px]">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-white/50" aria-hidden="true" />
          <span className="text-sm font-medium">No data source connected</span>
        </div>
        <p className="text-xs text-white/65">Live KPIs and trends stay unavailable until a source is connected.</p>
        <Link to="/monitor" className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-sea-glow px-3 text-sm font-semibold text-sea-ink transition hover:brightness-110">
          <Plug className="h-4 w-4" aria-hidden="true" /> Connect data source
        </Link>
      </div>
    );
  }
  const status = stale && fetchStatus === "live" ? { label: "Data stale", dot: "bg-warning" } : STATUS_COPY[fetchStatus] || STATUS_COPY.idle;
  return (
    <div className="sea-tile w-full p-4 sm:w-auto sm:min-w-[320px]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn("h-2 w-2 flex-shrink-0 rounded-full", status.dot, fetchStatus === "live" && "animate-pulse-glow shadow-[0_0_10px_2px_rgba(34,197,94,0.6)]")} aria-hidden="true" />
          <span className="truncate text-sm font-medium">{connection?.sourceName || connection?.sourceId || "Data source"}</span>
        </div>
        <span className="text-xs font-medium text-white/70">{status.label}</span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        <dt className="text-white/55">Last sample</dt>
        <dd className="text-right font-medium">{lastSampleAt ? formatAge(lastSampleAt, now) : "None yet"}</dd>
        <dt className="text-white/55">Samples this session</dt>
        <dd className="text-right font-mono font-medium">{sampleCount}</dd>
        {connection?.wellName && (
          <>
            <dt className="text-white/55">Well</dt>
            <dd className="truncate text-right font-medium">{connection.wellName}</dd>
          </>
        )}
      </dl>
      {fetchError && fetchStatus !== "live" && <p className="mt-2 text-xs text-red-300">{fetchError}</p>}
    </div>
  );
}

function HeroStat({ label, value, note, tone }) {
  const missing = value === null || value === undefined;
  return (
    <div className="sea-tile p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">{label}</p>
      <p className={cn("mt-2 font-mono text-[2rem] font-semibold leading-none", tone === "critical" ? "text-red-300" : tone === "warning" ? "text-amber-300" : "sea-glow-text")}>{missing ? "—" : value}</p>
      <p className="mt-2 truncate text-xs text-white/60">{note}</p>
    </div>
  );
}

function Panel({ title, action, children, className }) {
  return (
    <section className={cn("panel", className)}>
      <header className="panel-header">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export default function Dashboard() {
  const { isConnected, isLive, liveData, dataHistory, connection, fetchStatus, fetchError } = useLiveData();
  const now = useNow();

  const wellsQuery = useQuery({ queryKey: ["dashboard-wells"], queryFn: () => db.entities.Well.list("-created_date", 50) });
  const alertsQuery = useQuery({ queryKey: ["dashboard-alerts-active"], queryFn: () => db.entities.Alert.filter({ status: "active" }, "-created_date", 50), refetchInterval: 30000 });

  const wells = wellsQuery.data || [];
  const alerts = alertsQuery.data || [];
  const activeWells = wells.filter((well) => well.status === "drilling" || well.status === "tripping");
  const criticalAlerts = alerts.filter((alert) => alert.severity === "critical" || alert.severity === "emergency");

  const lastSampleAt = liveData?._t || null;
  const stale = lastSampleAt ? now - lastSampleAt > STALE_AFTER_MS : false;
  const isOpenLab = connection?.sourceId === "openlab";
  const freshness = lastSampleAt ? `${stale ? "Stale · " : ""}${formatAge(lastSampleAt, now)}` : isConnected ? "Awaiting first sample" : "No source connected";

  const availableKpis = useMemo(() => LIVE_KPIS.filter((kpi) => typeof liveData?.[kpi.key] === "number"), [liveData]);
  const kpis = liveData ? (availableKpis.length >= 4 ? availableKpis : LIVE_KPIS.slice(0, 8)) : LIVE_KPIS.slice(0, 8);
  const sessionMinutes = dataHistory.length > 1 ? Math.max(1, Math.round((dataHistory[dataHistory.length - 1]._t - dataHistory[0]._t) / 60000)) : 0;

  const operationalCount = (query, value) => (query.isError ? null : query.isLoading ? null : value);

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-8">
      <section className="sea-hero p-6 sm:p-8" aria-labelledby="cc-title">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-sea-glow">Command Center</p>
            <h1 id="cc-title" className="mt-3 max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              {connection?.wellName ? connection.wellName : "Your drilling operations, at a glance."}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70">
              Measured values come from the connected source; alerts and wells come from your organization's records.
            </p>
          </div>
          <DataSourceStatus
            isConnected={isConnected}
            connection={connection}
            fetchStatus={fetchStatus}
            fetchError={fetchError}
            lastSampleAt={lastSampleAt}
            sampleCount={dataHistory.length}
            stale={stale}
            now={now}
          />
        </div>
        <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <HeroStat
            label="Wells in progress"
            value={operationalCount(wellsQuery, activeWells.length)}
            note={wellsQuery.isError ? "Could not load wells" : wellsQuery.isLoading ? "Loading…" : `${wells.length} on record · drilling or tripping`}
          />
          <HeroStat
            label="Active alerts"
            value={operationalCount(alertsQuery, alerts.length)}
            tone={alerts.length > 0 && criticalAlerts.length === 0 ? "warning" : undefined}
            note={alertsQuery.isError ? "Could not load alerts" : alertsQuery.isLoading ? "Loading…" : "Detections awaiting review"}
          />
          <HeroStat
            label="Critical / emergency"
            value={operationalCount(alertsQuery, criticalAlerts.length)}
            tone={criticalAlerts.length > 0 ? "critical" : undefined}
            note={criticalAlerts.length > 0 ? "Requires engineer review" : "None active"}
          />
        </div>
      </section>

      <section aria-labelledby="live-kpis" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="live-kpis" className="text-lg font-semibold tracking-tight text-foreground">Live drilling parameters</h2>
          <p className="text-xs text-muted-foreground">
            {isOpenLab || !isConnected ? "Metric units" : "Units as reported by the source"} · {freshness}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
          {kpis.map((kpi) => (
            <KpiCard
              key={kpi.key}
              title={kpi.title}
              value={typeof liveData?.[kpi.key] === "number" ? formatNumber(liveData[kpi.key], kpi.digits) : null}
              unit={isOpenLab ? kpi.unit : undefined}
              meta={typeof liveData?.[kpi.key] === "number" ? (stale ? "Stale" : "Measured") : isConnected ? "Not reported by source" : "No source"}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="trends" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="trends" className="text-lg font-semibold tracking-tight text-foreground">Drilling trends</h2>
          <p className="text-xs text-muted-foreground">
            {dataHistory.length > 1 ? `This session · ${dataHistory.length} samples over ~${sessionMinutes} min` : "Session trend appears after the first samples arrive"}
          </p>
        </div>
        {!isConnected ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-input bg-card px-6 py-14 text-center">
            <Activity className="mb-3 h-6 w-6 text-gray-400" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">No live trend data</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">Connect a drilling data source to plot ROP, WOB, standpipe pressure and flow from real measurements.</p>
            <Link to="/monitor" className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
              Open Live Monitor <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <DrillingChart data={dataHistory} dataKey="rop" title="Rate of penetration" unit={isOpenLab ? "m/h" : ""} color={CHART_COLORS.blue} />
            <DrillingChart data={dataHistory} dataKey="wob" title="Weight on bit" unit={isOpenLab ? "kN" : ""} color={CHART_COLORS.charcoal} />
            <DrillingChart data={dataHistory} dataKey="spp" title="Standpipe pressure" unit={isOpenLab ? "bar" : ""} color={CHART_COLORS.teal} />
            <DrillingChart
              data={dataHistory}
              title="Flow in vs flow out"
              unit={isOpenLab ? "L/min" : ""}
              digits={0}
              series={[
                { key: "flowIn", label: "Flow in", color: CHART_COLORS.blue },
                { key: "flowOut", label: "Flow out", color: CHART_COLORS.charcoal },
              ]}
            />
          </div>
        )}
        {isConnected && !isLive && (
          <p className="text-xs text-muted-foreground">The source is connected but is not currently returning measurements. Trends resume when samples arrive.</p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Active alerts and critical events"
          action={<Link to="/alerts" className="text-xs font-medium text-primary hover:text-primary-hover hover:underline">View all alerts</Link>}
        >
          {alertsQuery.isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading alerts…</p>
          ) : alertsQuery.isError ? (
            <p className="py-8 text-center text-sm text-critical">Alerts could not be loaded. Check your connection and permissions.</p>
          ) : (
            <>
              <p className="mb-1 text-xs text-muted-foreground">Sorted by severity, then most recent. Alerts are detections for review, not approved decisions.</p>
              <AlertsFeed alerts={alerts} maxItems={8} />
            </>
          )}
        </Panel>

        <Panel title="Shortcuts">
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
            {SHORTCUTS.map((shortcut) => (
              <li key={shortcut.path}>
                <Link to={shortcut.path} className="group flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 transition-all hover:-translate-y-0.5 hover:border-sea-glow/60 hover:shadow-lift">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-accent text-primary transition-colors group-hover:bg-primary group-hover:text-sea-glow">
                    <shortcut.icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-foreground">{shortcut.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{shortcut.description}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-gray-400 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                </Link>
              </li>
            ))}
            <li>
              <Link to="/guide" className="group flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground">
                <BookOpen className="h-4 w-4" aria-hidden="true" /> Platform guide
              </Link>
            </li>
          </ul>
        </Panel>
      </div>

      <Panel
        title="Well status"
        action={<Link to="/wells" className="text-xs font-medium text-primary hover:text-primary-hover hover:underline">Manage wells</Link>}
      >
        {wellsQuery.isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading wells…</p>
        ) : wellsQuery.isError ? (
          <p className="py-8 text-center text-sm text-critical">Wells could not be loaded. Check your connection and permissions.</p>
        ) : wells.length === 0 ? (
          <div className="py-10 text-center">
            <Drill className="mx-auto mb-2 h-6 w-6 text-gray-400" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">No wells on record</p>
            <p className="mt-1 text-sm text-muted-foreground">Add wells from the Wells page to track status and depth.</p>
          </div>
        ) : (
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-medium">Well</th>
                  <th scope="col" className="px-4 py-2 font-medium">Field</th>
                  <th scope="col" className="px-4 py-2 font-medium">Status</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Current depth</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Target depth</th>
                  <th scope="col" className="px-4 py-2 font-medium">Risk</th>
                  <th scope="col" className="px-4 py-2"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {wells.slice(0, 10).map((well) => {
                  const status = WELL_STATUS[well.status] || { label: well.status || "Unknown", dot: "bg-gray-400" };
                  const current = well.current_depth_ft != null && well.current_depth_ft !== "" ? Number(well.current_depth_ft) : null;
                  const target = well.target_depth_ft != null && well.target_depth_ft !== "" ? Number(well.target_depth_ft) : null;
                  return (
                    <tr key={well.id} className="hover:bg-secondary/60">
                      <td className="px-4 py-2.5 font-medium text-foreground">{well.name}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{well.field || "—"}</td>
                      <td className="px-4 py-2.5">
                        <span className="inline-flex items-center gap-1.5 text-foreground">
                          <span className={cn("h-1.5 w-1.5 rounded-full", status.dot)} aria-hidden="true" />
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono">{Number.isFinite(current) ? `${current.toLocaleString()} ft` : <span className="text-muted-foreground">Unavailable</span>}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{Number.isFinite(target) ? `${target.toLocaleString()} ft` : <span className="text-muted-foreground">Not set</span>}</td>
                      <td className="px-4 py-2.5">
                        {well.risk_level ? (
                          <span className={cn("rounded-md border px-2 py-0.5 text-xs font-medium capitalize", RISK_STYLE[well.risk_level] || "border-border")}>{well.risk_level}</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not assessed</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link to={`/wells?id=${well.id}`} className="text-xs font-medium text-primary hover:text-primary-hover hover:underline">Open</Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {wells.length > 10 && <p className="px-4 pt-3 text-xs text-muted-foreground">Showing 10 of {wells.length} wells.</p>}
          </div>
        )}
      </Panel>
    </div>
  );
}
