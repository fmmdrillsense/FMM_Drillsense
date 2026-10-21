import db from "@/lib/db";

import { useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  WifiOff, Wifi, AlertOctagon, ShieldAlert, Activity,
  RefreshCw, ExternalLink, PlayCircle, BookOpen, Gauge,
  TrendingUp, Droplets, Zap, Info, ChevronDown, ChevronRight, Plug, Trash2
} from "lucide-react";
import { cn } from "@/lib/utils";
import ConnectionPanel from "@/components/monitor/ConnectionPanel";
import KickDetectionEngine from "@/components/monitor/KickDetectionEngine";
import SetpointsPanel from "@/components/monitor/SetpointsPanel";
import MultiTagChart from "@/components/monitor/MultiTagChart";
import { useLiveData } from "@/lib/LiveDataContext";
import { SEA, GRID_STROKE, AXIS_STROKE, TOOLTIP_STYLE, VALUE_PILL_STYLE, PillTick, formatClock } from "@/lib/chartTheme";

import { Link } from "react-router-dom";

// Sea-blue line colours keyed by the role each trend plays.
const TREND_COLORS = { primary: SEA.abyss, secondary: SEA.mid, accent: SEA.blue, teal: "#0E7490" };

// ─── Chart tooltip ───────────────────────────────────────────────────
const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={TOOLTIP_STYLE} className="p-2">
      <p className="mb-1 text-xs font-semibold" style={{ color: SEA.blue }}>{formatClock(label)}</p>
      {payload.map((e, i) => (
        <div key={i} className="flex items-center gap-1.5 py-0.5">
          <div className="w-2 h-2 rounded-full" style={{ background: e.color }} />
          <span className="text-xs" style={{ color: SEA.abyss }}>{e.name}</span>
          <span className="ml-auto" style={VALUE_PILL_STYLE}>{Number(e.value).toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
};

// ─── Single parameter gauge card ─────────────────────────────────────
function LiveGauge({ label, value, unit, min, max, warn, crit, dec = 1, tooltip }) {
  const [showTip, setShowTip] = useState(false);
  if (value == null) return (
    <div className="rounded-xl border border-border bg-card p-4 opacity-40 flex flex-col gap-1">
      <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">{label}</span>
      <div className="text-2xl font-bold font-mono text-muted-foreground">—</div>
      <div className="text-[10px] text-muted-foreground">{unit}</div>
    </div>
  );
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  const isCrit = crit != null && value >= crit;
  const isWarn = warn != null && value >= warn && !isCrit;
  return (
    <div className={cn(
      "rounded-xl border bg-card p-4 transition-all duration-200 relative",
      isCrit ? "border-critical/50 bg-critical/5 shadow-critical/20 shadow-md" :
      isWarn ? "border-warning/40 bg-warning/5" : "border-border"
    )}>
      {tooltip && (
        <button
          className="absolute top-3 right-3 text-muted-foreground/40 hover:text-muted-foreground"
          onMouseEnter={() => setShowTip(true)}
          onMouseLeave={() => setShowTip(false)}
        >
          <Info className="w-3 h-3" />
        </button>
      )}
      {showTip && tooltip && (
        <div className="absolute z-10 top-8 right-2 bg-popover border border-border rounded-lg p-2 text-[10px] text-muted-foreground w-44 shadow-xl leading-relaxed">
          {tooltip}
        </div>
      )}
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">{label}</span>
        {isCrit && <span className="text-[9px] font-bold text-critical bg-critical/20 px-1.5 py-0.5 rounded animate-pulse">⚠ ALERT</span>}
        {isWarn && <span className="text-[9px] font-bold text-warning bg-warning/20 px-1.5 py-0.5 rounded">HIGH</span>}
      </div>
      <div className="flex items-baseline gap-1 mb-2">
        <span className={cn("text-2xl font-bold font-mono leading-none",
          isCrit ? "text-critical" : isWarn ? "text-warning" : "text-foreground")}>
          {value.toFixed(dec)}
        </span>
        <span className="text-xs text-muted-foreground">{unit}</span>
      </div>
      <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
        <div className={cn("h-full rounded-full transition-all duration-500",
          isCrit ? "bg-critical" : isWarn ? "bg-warning" : "bg-primary"
        )} style={{ width: `${pct}%` }} />
      </div>
      <div className="flex justify-between mt-1 text-[9px] text-muted-foreground/50 font-mono">
        <span>{min}</span><span>{max}</span>
      </div>
    </div>
  );
}

// ─── Trend chart ─────────────────────────────────────────────────────
function TrendChart({ data, dataKey, color = TREND_COLORS.primary, label, unit, warnLine }) {
  const latest = data[data.length - 1]?.[dataKey];
  return (
    <div className="rounded-xl border bg-white p-4" style={{ borderColor: SEA.pale }}>
      <div className="flex items-center justify-between mb-3 gap-2">
        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: SEA.abyss }}>{label}</span>
        <span style={VALUE_PILL_STYLE}>
          {latest != null ? Number(latest).toFixed(2) : "—"} {unit}
        </span>
      </div>
      <ResponsiveContainer width="100%" height={130}>
        <LineChart data={data} style={{ background: "#FFFFFF" }}>
          <CartesianGrid strokeDasharray="3 5" stroke={GRID_STROKE} />
          <XAxis dataKey="time" hide />
          <YAxis tick={<PillTick />} stroke={AXIS_STROKE} tickLine={false} axisLine={{ stroke: AXIS_STROKE }} width={56} domain={["auto", "auto"]} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: SEA.light }} />
          {warnLine && <ReferenceLine y={warnLine} stroke="#DC2626" strokeDasharray="4 2" strokeWidth={1} />}
          <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} dot={false} name={label} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Alert banner ────────────────────────────────────────────────────
function AlertBanner({ alert, onDismiss }) {
  const colors = {
    emergency: "bg-critical border-critical text-white",
    critical: "bg-critical/20 border-critical/50 text-critical",
    warning: "bg-warning/20 border-warning/50 text-warning",
  };
  return (
    <div className={cn("rounded-xl border p-4 flex items-start gap-3", colors[alert.severity] || colors.warning)}>
      <AlertOctagon className="w-5 h-5 flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-bold">{alert.title}</span>
          <Badge variant="outline" className="text-[10px] opacity-80">{alert.detection_level}</Badge>
          <span className="text-[10px] opacity-70 ml-auto">{alert.ai_confidence}% confidence</span>
        </div>
        <p className="text-xs opacity-90 mt-0.5">{alert.description}</p>
        {alert.recommended_action && (
          <p className="text-[11px] font-semibold mt-1.5 opacity-95">→ {alert.recommended_action}</p>
        )}
      </div>
      <button onClick={onDismiss} className="text-xs opacity-60 hover:opacity-100 flex-shrink-0 font-bold text-xl leading-none">×</button>
    </div>
  );
}

// ─── Section header helper ─────────────────────────────────────────
function SectionHeader({ icon: Icon, title, subtitle, color = "text-primary", badge }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center bg-primary/10")}>
        <Icon className={cn("w-4 h-4", color)} />
      </div>
      <div className="flex-1 min-w-0">
        <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">{title}</h2>
        {subtitle && <p className="text-[11px] text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {badge}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────
export default function RealTimeMonitor() {
  const {
    connection, liveData, dataHistory, fetchStatus, simulationActive,
    isConnected, isLive, connect, disconnect, hiRateTick,
  } = useLiveData();


  const [selectedWell, setSelectedWell] = useState("");
  const [activeView, setActiveView] = useState("overview"); // overview | gauges | trends
  const [activeAlerts, setActiveAlerts] = useState([]);
  const [connectionOpen, setConnectionOpen] = useState(!isConnected);

  const { data: wells = [] } = useQuery({
    queryKey: ["wells"],
    queryFn: () => db.entities.Well.list("-created_date", 50),
    initialData: [],
  });

  const selectedWellObj = wells.find(w => w.id === selectedWell);

  const handleNewAlert = useCallback((alert) => {
    setActiveAlerts(prev => [{ ...alert, id: Date.now() }, ...prev].slice(0, 5));
  }, []);

  const dismissAlert = (id) => setActiveAlerts(prev => prev.filter(a => a.id !== id));

  const p = liveData || {};

  const flowDelta = p.flowDelta ?? 0;
  // L/min thresholds: 8 GPM ≈ 30 L/min, 15 GPM ≈ 57 L/min. Gas in L/min: 50 warn, 150 crit.
  const safetyStatus = !isLive ? "OFFLINE"
    : flowDelta > 57 || (p.pitVol && p.pitVol > (p.pitVol - 0) && false) ? "DANGER"
    : flowDelta > 57 ? "DANGER"
    : flowDelta > 30 || (p.gas && p.gas > 150) ? "CAUTION"
    : "SAFE";

  const safetyConf = {
    OFFLINE:  { label: "OFFLINE", color: "text-muted-foreground", bg: "bg-muted/20", border: "border-border", dot: "bg-muted-foreground" },
    SAFE:     { label: "NORMAL OPERATIONS", color: "text-success", bg: "bg-success/10", border: "border-success/30", dot: "bg-success" },
    CAUTION:  { label: "CAUTION — MONITOR CLOSELY", color: "text-warning", bg: "bg-warning/10", border: "border-warning/30", dot: "bg-warning" },
    DANGER:   { label: "KICK RISK — TAKE ACTION NOW", color: "text-critical", bg: "bg-critical/15", border: "border-critical/50", dot: "bg-critical animate-pulse" },
  }[safetyStatus];

  // Gauges — units match OpenLab UI: bar, L/min, SG, m/h, kN, kNm, m³, rpm.
  const GAUGE_DEFS = [
    { label: "Flow In", key: "flowIn", unit: "L/min", min: 0, max: 4000, tooltip: "Drilling-mud volumetric flow into the well. OpenLab reports m³/s; shown here as L/min." },
    { label: "Flow Out", key: "flowOut", unit: "L/min", min: 0, max: 4000, warn: (p.flowIn || 0) + 30, crit: (p.flowIn || 0) + 57, tooltip: "Return flow. Sustained Out > In suggests influx (kick)." },
    { label: "Flow Δ (Out − In)", key: "flowDelta", unit: "L/min", min: -60, max: 200, warn: 30, crit: 57, tooltip: ">30 L/min caution, >57 L/min possible kick." },
    { label: "Standpipe Pressure", key: "spp", unit: "bar", min: 0, max: 350, warn: 280, crit: 310, dec: 1, tooltip: "Pressure in the drill string (SI: Pa, shown in bar)." },
    { label: "ECD", key: "ecd", unit: "SG", min: 1.0, max: 2.0, warn: 1.70, crit: 1.85, dec: 2, tooltip: "Equivalent Circulating Density (kg/m³ ÷ 1000). Must stay between pore pressure and fracture gradient." },
    { label: "Gas Flow Out", key: "gas", unit: "L/min", min: 0, max: 500, warn: 50, crit: 150, dec: 0, tooltip: "Gas in returns. Spikes can indicate a kick or gas zone." },
    { label: "ROP", key: "rop", unit: "m/h", min: 0, max: 60, warn: 50, tooltip: "Rate of penetration. Sudden rise can indicate softer rock or gas zone." },
    { label: "Weight on Bit", key: "wob", unit: "kN", min: 0, max: 300, warn: 250, tooltip: "Axial force applied on the bit (N → kN)." },
    { label: "Surface RPM", key: "rpm", unit: "rpm", min: 0, max: 250, warn: 200, dec: 0, tooltip: "Top-drive rotary speed." },
    { label: "Surface Torque", key: "torque", unit: "kNm", min: 0, max: 50, warn: 35, crit: 45, dec: 1, tooltip: "Rotational resistance on the drill string (Nm → kNm)." },
    { label: "Pit Volume", key: "pitVol", unit: "m³", min: 0, max: 200, dec: 1, tooltip: "Active pit volume (m³). Increase while drilling indicates fluid entering the well." },
    { label: "Hook Load", key: "hookLoad", unit: "kN", min: 0, max: 3000, dec: 0, tooltip: "Hookload at the top drive (N → kN)." },
    { label: "Bit Depth", key: "bitDepth", unit: "m", min: 0, max: 6000, dec: 1, tooltip: "Drill bit measured depth." },
    { label: "Total Depth", key: "holeDepth", unit: "m", min: 0, max: 6000, dec: 1, tooltip: "Total hole depth (TD)." },
    { label: "Choke Opening", key: "chokeOpening", unit: "0–1", min: 0, max: 1, dec: 2, tooltip: "Choke valve opening fraction (1 = fully open)." },
    { label: "Mud Temp Out", key: "mudTempOut", unit: "°C", min: 0, max: 120, warn: 90, dec: 1, tooltip: "Return mud temperature (K → °C)." },
  ];

  return (
    <div className="space-y-5">

      {/* ── Page Header ──────────────────────────────────────────────── */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <span className="sea-bar mb-3" aria-hidden="true" />
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground">Live Monitor</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isLive
              ? `Streaming from ${connection?.sourceName} in real time`
              : isConnected
              ? `Connected to ${connection?.sourceName} — waiting for simulation`
              : "Connect a live data source below to begin real-time monitoring"}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Safety status pill */}
          <div className={cn("flex items-center gap-2 px-4 py-2 rounded-xl border font-bold text-sm", safetyConf.bg, safetyConf.border, safetyConf.color)}>
            <span className={cn("w-2 h-2 rounded-full", safetyConf.dot)} />
            {safetyConf.label}
          </div>
          {isLive && (
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary/10 border border-primary/20">
              <Wifi className="w-3.5 h-3.5 text-primary animate-pulse" />
              <span className="text-xs font-bold font-mono text-primary">LIVE</span>
              <span className="text-[10px] text-muted-foreground font-mono">{dataHistory.length} pts</span>
            </div>
          )}
          <Link to="/guide">
            <Button size="sm" variant="outline" className="gap-1.5 text-xs">
              <BookOpen className="w-3.5 h-3.5" /> How to use
            </Button>
          </Link>
        </div>
      </div>

      {/* ── Step 1: Connection panel (collapsible) ──────── */}
      <div className="rounded-xl border border-border bg-card/50">
        <button
          type="button"
          onClick={() => setConnectionOpen((v) => !v)}
          className="w-full flex items-center gap-2 px-4 py-3 text-left hover:bg-secondary/30 transition-colors rounded-xl"
        >
          {connectionOpen ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
          <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-center font-bold text-[10px] flex items-center justify-center">1</span>
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Connect Your Data Source</span>
          <span className="ml-auto flex items-center gap-1.5">
            {isConnected ? (
              <span className="flex items-center gap-1 text-[10px] font-bold text-success">
                <Wifi className="w-3 h-3" /> CONNECTED
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
                <Plug className="w-3 h-3" /> OFFLINE
              </span>
            )}
          </span>
        </button>
        {connectionOpen && (
          <div className="px-4 pb-4 pt-1 border-t border-border">
            <ConnectionPanel connection={connection} onConnect={connect} onDisconnect={disconnect} />
          </div>
        )}
      </div>

      {/* ── Kick detection engine — silent, fires alerts (sub-second + statistical) ── */}
      {isConnected && (
        <KickDetectionEngine
          data={dataHistory}
          hiRateTick={hiRateTick}
          enabled={true}
          wellId={selectedWell}
          wellName={selectedWellObj?.name || connection?.sourceName}
          onAlert={handleNewAlert}
        />
      )}

      {/* ── Live time and depth graphs ─────── */}
      {isConnected && (
        <MultiTagChart dataHistory={dataHistory} />
      )}


      {/* ── Alert banners ─────────────────────────────────── */}
      {activeAlerts.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold text-critical uppercase tracking-wider flex items-center gap-1.5">
              <AlertOctagon className="w-3.5 h-3.5" /> Active Kick Detection Alerts
            </p>
            <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs" onClick={() => setActiveAlerts([])}>
              <Trash2 className="w-3.5 h-3.5" /> Clear messages
            </Button>
          </div>
          {activeAlerts.map(a => (
            <AlertBanner key={a.id} alert={a} onDismiss={() => dismissAlert(a.id)} />
          ))}
        </div>
      )}

      {/* ── OFFLINE placeholder ───────────────────────────── */}
      {!isConnected && (
        <div className="rounded-xl border-2 border-dashed border-border bg-card/30 flex flex-col items-center justify-center py-20 gap-4">
          <WifiOff className="w-14 h-14 text-muted-foreground/20" />
          <div className="text-center max-w-sm">
            <p className="text-base font-semibold text-muted-foreground">No Live Data Source Connected</p>
            <p className="text-sm text-muted-foreground/60 mt-1">
              Use the connection panel above to connect OpenLab, a WITSML server, or any custom drilling API.
              All data shown here comes directly from your source — nothing is simulated.
            </p>
          </div>
          <Link to="/guide">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <BookOpen className="w-3.5 h-3.5" /> View Setup Guide
            </Button>
          </Link>
        </div>
      )}

      {/* ── Connected but no simulation data ─────────────── */}
      {isConnected && !isLive && fetchStatus !== "fetching" && (
        <div className="rounded-xl border border-warning/30 bg-warning/5 p-6 space-y-4">
          <div className="flex items-start gap-3">
            <PlayCircle className="w-10 h-10 text-warning/60 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-base font-semibold text-warning">Waiting for simulation data</p>
              <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
                Connected to <strong className="text-foreground">{connection?.sourceName}</strong>. Pick a simulation
                below — DrillSense will start streaming as soon as it produces time steps. You can also push setpoints
                from here to control the run remotely.
              </p>
            </div>
            <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => window.location.reload()}>
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
          </div>
          <SetpointsPanel />
        </div>
      )}

      {/* ── Fetching spinner ──────────────────────────────── */}
      {isConnected && fetchStatus === "fetching" && !isLive && (
        <div className="rounded-xl border border-border bg-card flex items-center justify-center py-12 gap-3">
          <RefreshCw className="w-5 h-5 text-primary animate-spin" />
          <p className="text-sm text-muted-foreground">Polling {connection?.sourceName} for data...</p>
        </div>
      )}

      {/* ── LIVE DATA SECTIONS ───────────────────────────── */}
      {isLive && liveData && (
        <>
          <SetpointsPanel />
          {/* Step 2: Map to a well */}
          <div className="rounded-xl border border-border bg-card/50 p-4">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-center font-bold text-[10px] flex items-center justify-center">2</span>
              Map Data to a Well (Optional)
              <span className="text-[10px] normal-case font-normal text-muted-foreground/60 ml-1">— links alerts and logs to a specific well record</span>
            </p>
            <Select value={selectedWell} onValueChange={setSelectedWell}>
              <SelectTrigger className="w-64 bg-secondary/50 text-sm h-9">
                <SelectValue placeholder="Select a well to link data to..." />
              </SelectTrigger>
              <SelectContent>
                {wells.map(w => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Step 3: View picker */}
          <div>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-center font-bold text-[10px] flex items-center justify-center">3</span>
              View Live Data
            </p>
            <div className="flex gap-2 mb-4 flex-wrap">
              {[
                { key: "overview", label: "Overview", icon: Activity },
                { key: "gauges", label: "All Gauges", icon: Gauge },
                { key: "trends", label: "Trend Charts", icon: TrendingUp },
              ].map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => setActiveView(key)}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-all",
                    activeView === key
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-secondary/50 border-border text-muted-foreground hover:text-foreground hover:border-border/80"
                  )}
                >
                  <Icon className="w-4 h-4" />{label}
                </button>
              ))}
            </div>

            {/* ── OVERVIEW TAB ─────────────────────────────── */}
            {activeView === "overview" && (
              <div className="space-y-4">
                {/* Kick detection risk summary */}
                <div className={cn(
                  "rounded-xl border p-5",
                  safetyStatus === "DANGER" ? "border-critical/40 bg-critical/10" :
                  safetyStatus === "CAUTION" ? "border-warning/30 bg-warning/5" :
                  "border-success/20 bg-success/5"
                )}>
                  <SectionHeader
                    icon={ShieldAlert}
                    title="Kick Detection — Well Safety"
                    subtitle="Monitors three key early-warning indicators. Green = safe, Yellow = watch, Red = act immediately."
                    color={safetyStatus === "DANGER" ? "text-critical" : safetyStatus === "CAUTION" ? "text-warning" : "text-success"}
                    badge={<Badge variant="outline" className="text-[10px]">Auto-monitoring L1+L2</Badge>}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                      {
                        label: "Flow Imbalance",
                        desc: "More fluid coming out than going in. Indicates fluid entering wellbore.",
                        val: Math.min(100, Math.max(0, (flowDelta / 15) * 100)),
                        raw: flowDelta.toFixed(1), unit: "GPM Δ"
                      },
                      {
                        label: "Pit Volume Gain",
                        desc: "Surface mud pit level rising. Direct sign of an influx entering the well.",
                        val: Math.min(100, Math.max(0, (((p.pitVol || 310) - 310) / 15) * 100)),
                        raw: (p.pitVol || 0).toFixed(0), unit: "bbl"
                      },
                      {
                        label: "Gas Influx",
                        desc: "Gas detected in return mud. High readings mean gas zone or active kick.",
                        val: Math.min(100, Math.max(0, ((p.gas || 0) / 300) * 100)),
                        raw: (p.gas || 0).toFixed(0), unit: "units"
                      },
                    ].map((item, i) => (
                      <div key={i} className="rounded-lg bg-background/40 p-3 border border-border/50">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs font-semibold text-foreground">{item.label}</span>
                          <span className={cn("text-sm font-bold font-mono",
                            item.val > 65 ? "text-critical" : item.val > 35 ? "text-warning" : "text-success")}>
                            {item.val.toFixed(0)}%
                          </span>
                        </div>
                        <p className="text-[10px] text-muted-foreground mb-2 leading-relaxed">{item.desc}</p>
                        <div className="h-2 rounded-full bg-secondary overflow-hidden">
                          <div className={cn("h-full rounded-full transition-all duration-300",
                            item.val > 65 ? "bg-critical" : item.val > 35 ? "bg-warning" : "bg-success"
                          )} style={{ width: `${item.val}%` }} />
                        </div>
                        <div className="mt-1.5 text-[10px] text-muted-foreground font-mono">Current: {item.raw} {item.unit}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Key parameters grid — most important 8 */}
                <div className="rounded-xl border border-border bg-card p-5">
                  <SectionHeader
                    icon={Activity}
                    title="Key Drilling Parameters"
                    subtitle="Most critical values updated every second from your connected source."
                    badge={<span className="text-[10px] text-success font-mono font-bold">● REAL DATA</span>}
                  />
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {GAUGE_DEFS.slice(0, 8).map(g => (
                      <LiveGauge
                        key={g.key}
                        label={g.label} value={p[g.key]} unit={g.unit}
                        min={g.min} max={g.max} warn={g.warn} crit={g.crit}
                        dec={g.dec} tooltip={g.tooltip}
                      />
                    ))}
                  </div>
                </div>

                {/* Flow & pressure mini charts */}
                <div className="rounded-xl border border-border bg-card p-5">
                  <SectionHeader
                    icon={TrendingUp}
                    title="Real-Time Trends"
                    subtitle="Last few minutes of data plotted as lines. Dashed red line = warning threshold."
                  />
                  {dataHistory.length > 3 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      <TrendChart data={dataHistory} dataKey="flowIn" label="Flow In" unit="L/min" color={TREND_COLORS.primary} />
                      <TrendChart data={dataHistory} dataKey="flowOut" label="Flow Out" unit="L/min" color={TREND_COLORS.secondary} />
                      <TrendChart data={dataHistory} dataKey="flowDelta" label="Flow Δ (Kick Indicator)" unit="L/min" color={TREND_COLORS.accent} warnLine={30} />
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground text-sm">
                      <Activity className="w-6 h-6 mx-auto mb-2 animate-pulse text-primary" />
                      Collecting data history... ({dataHistory.length} samples so far)
                    </div>
                  )}
                </div>

                {/* Raw data table */}
                <div className="rounded-xl border border-border bg-card p-5">
                  <SectionHeader
                    icon={Droplets}
                    title="All Live Parameters — Raw Table"
                    subtitle="Full list of parameters received from your data source this second."
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-0">
                    {[
                      { label: "Flow In", value: p.flowIn, unit: "L/min" },
                      { label: "Flow Out", value: p.flowOut, unit: "L/min", warn: p.flowOut > (p.flowIn || 0) + 30 },
                      { label: "Flow Δ", value: p.flowDelta, unit: "L/min", warn: (p.flowDelta || 0) > 30 },
                      { label: "SPP", value: p.spp, unit: "bar" },
                      { label: "ROP", value: p.rop, unit: "m/h" },
                      { label: "ECD", value: p.ecd, unit: "SG", warn: (p.ecd || 0) > 1.70 },
                      { label: "WOB", value: p.wob, unit: "kN" },
                      { label: "RPM", value: p.rpm, unit: "rpm" },
                      { label: "Torque", value: p.torque, unit: "kNm", warn: (p.torque || 0) > 35 },
                      { label: "Gas Flow Out", value: p.gas, unit: "L/min", warn: (p.gas || 0) > 150 },
                      { label: "Pit Volume", value: p.pitVol, unit: "m³" },
                      { label: "Hook Load", value: p.hookLoad, unit: "kN" },
                      { label: "Bit Depth", value: p.bitDepth, unit: "m" },
                      { label: "Hole Depth", value: p.holeDepth, unit: "m" },
                      { label: "Mud Density In", value: p.mudDensityIn, unit: "SG" },
                      { label: "Mud Density Out", value: p.mudDensityOut, unit: "SG" },
                    ].map((row, i) => (
                      <div key={i} className={cn(
                        "flex justify-between items-center py-1.5 border-b border-border/20 last:border-0",
                        row.warn && "text-warning"
                      )}>
                        <span className="text-[11px] text-muted-foreground">{row.label}</span>
                        <span className="font-mono font-bold text-xs">
                          {row.value != null ? Number(row.value).toFixed(1) : <span className="text-muted-foreground/40">—</span>}
                          <span className="text-muted-foreground font-normal text-[10px] ml-0.5">{row.unit}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 pt-2 border-t border-border flex justify-between text-[10px] text-muted-foreground">
                    <span>{dataHistory.length} samples recorded • Source: {connection?.sourceName}</span>
                    <span className="font-mono">{liveData?.time}</span>
                  </div>
                </div>
              </div>
            )}

            {/* ── ALL GAUGES TAB ───────────────────────────── */}
            {activeView === "gauges" && (
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 flex items-start gap-2">
                  <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-muted-foreground">
                    Hover the <Info className="w-3 h-3 inline mx-0.5" /> icon on any gauge to learn what that parameter means.
                    Color changes: <span className="text-warning">Yellow</span> = high, <span className="text-critical">Red</span> = alert threshold exceeded.
                  </p>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
                  {GAUGE_DEFS.map(g => (
                    <LiveGauge
                      key={g.key}
                      label={g.label} value={p[g.key]} unit={g.unit}
                      min={g.min} max={g.max} warn={g.warn} crit={g.crit}
                      dec={g.dec} tooltip={g.tooltip}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* ── TRENDS TAB ────────────────────────────────── */}
            {activeView === "trends" && (
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 flex items-start gap-2">
                  <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-muted-foreground">
                    Each chart shows the last {dataHistory.length} samples. The dashed red line is the warning threshold.
                    A sudden spike or steady rise toward the red line is a warning sign.
                  </p>
                </div>
                {dataHistory.length > 3 ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
                    <TrendChart data={dataHistory} dataKey="flowIn" label="Flow In" unit="L/min" color={TREND_COLORS.primary} />
                    <TrendChart data={dataHistory} dataKey="flowOut" label="Flow Out" unit="L/min" color={TREND_COLORS.secondary} />
                    <TrendChart data={dataHistory} dataKey="flowDelta" label="Flow Δ — Kick Indicator" unit="L/min" color={TREND_COLORS.accent} warnLine={30} />
                    <TrendChart data={dataHistory} dataKey="spp" label="Standpipe Pressure" unit="bar" color={TREND_COLORS.primary} warnLine={280} />
                    <TrendChart data={dataHistory} dataKey="pitVol" label="Pit Volume" unit="m³" color={TREND_COLORS.teal} />
                    <TrendChart data={dataHistory} dataKey="gas" label="Gas Flow Out" unit="L/min" color={TREND_COLORS.secondary} warnLine={150} />
                    <TrendChart data={dataHistory} dataKey="rop" label="Rate of Penetration" unit="m/h" color={TREND_COLORS.accent} />
                    <TrendChart data={dataHistory} dataKey="ecd" label="ECD" unit="SG" color={TREND_COLORS.primary} warnLine={1.70} />
                    <TrendChart data={dataHistory} dataKey="torque" label="Torque" unit="kNm" color={TREND_COLORS.teal} warnLine={35} />
                  </div>
                ) : (
                  <div className="text-center py-12 text-muted-foreground text-sm">
                    <Activity className="w-8 h-8 mx-auto mb-2 animate-pulse text-primary" />
                    Collecting data history... ({dataHistory.length} samples so far — need at least 4)
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Live status footer */}
          <div className="flex items-center justify-between text-[10px] text-muted-foreground px-1">
            <span>Source: {connection?.sourceName} • Polling every 3 seconds</span>
            <span className="font-mono">Last update: {liveData?.time}</span>
          </div>
        </>
      )}
    </div>
  );
}
