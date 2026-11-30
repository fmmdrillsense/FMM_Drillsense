import db from "@/lib/db";

import { useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  WifiOff, Wifi, AlertOctagon, ShieldAlert, Activity,
  RefreshCw, PlayCircle, BookOpen, Gauge,
  TrendingUp, Info, ChevronDown, ChevronRight, Plug, Trash2
} from "lucide-react";
import { cn } from "@/lib/utils";
import ConnectionPanel from "@/components/monitor/ConnectionPanel";
import KickDetectionEngine from "@/components/monitor/KickDetectionEngine";
import SetpointsPanel from "@/components/monitor/SetpointsPanel";
import MultiTagChart from "@/components/monitor/MultiTagChart";
import { useLiveData } from "@/lib/LiveDataContext";

import { Link } from "react-router-dom";

// ─── Single parameter gauge card ─────────────────────────────────────
function LiveGauge({ label, value, unit, min, max, warn, crit, dec = 1, tooltip }) {
  const [showTip, setShowTip] = useState(false);
  if (value == null) return (
    <div className="rounded-xl border border-dashed border-border bg-secondary/20 p-4 flex flex-col gap-1">
      <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">{label}</span>
      <div className="text-xl font-semibold font-mono text-muted-foreground">—</div>\n      <div className="text-[10px] text-muted-foreground">Not supplied by source</div>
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
          <span className="text-[10px] opacity-70 ml-auto">{alert.ai_confidence != null ? `${alert.ai_confidence}% model estimate` : "Rule-based screening"}</span>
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

  const flowDelta = p.flowDelta;
  // Live values are normalized to L/min. Screening thresholds are applied only where configured by the detection rules.
  // Screening thresholds mirror the kick engine's flow limits (8 / 15 GPM converted to L/min)
  // and gas limits. These are review prompts, never a stand-alone well-safety determination.
  const hasScreeningInputs = flowDelta != null || p.gas != null;
  const safetyStatus = !isLive ? "OFFLINE"
    : !hasScreeningInputs ? "INSUFFICIENT"
    : (flowDelta != null && flowDelta >= 56.8) || (p.gas != null && p.gas >= 300) ? "DANGER"
    : (flowDelta != null && flowDelta >= 30.3) || (p.gas != null && p.gas >= 150) ? "CAUTION"
    : "OBSERVATION";

  const safetyConf = {
    OFFLINE:      { label: "OFFLINE · NO CURRENT DATA", color: "text-muted-foreground", bg: "bg-muted/20", border: "border-border", dot: "bg-muted-foreground" },
    INSUFFICIENT: { label: "INSUFFICIENT SCREENING DATA", color: "text-muted-foreground", bg: "bg-muted/20", border: "border-border", dot: "bg-muted-foreground" },
    OBSERVATION:  { label: "NO LISTED SCREENING TRIGGER", color: "text-primary", bg: "bg-primary/5", border: "border-primary/20", dot: "bg-primary" },
    CAUTION:      { label: "SCREENING INDICATOR · REVIEW", color: "text-warning", bg: "bg-warning/10", border: "border-warning/30", dot: "bg-warning" },
    DANGER:       { label: "ELEVATED INDICATOR · URGENT REVIEW", color: "text-critical", bg: "bg-critical/10", border: "border-critical/40", dot: "bg-critical animate-pulse" },
  }[safetyStatus];

  // Gauges — units match OpenLab UI: bar, L/min, SG, m/h, kN, kNm, m³, rpm.
  const GAUGE_DEFS = [
    { label: "Flow In", key: "flowIn", unit: "L/min", min: 0, max: 4000, tooltip: "Drilling-mud volumetric flow into the well. OpenLab reports m³/s; shown here as L/min." },
    { label: "Flow Out", key: "flowOut", unit: "L/min", min: 0, max: 4000, warn: p.flowIn != null ? p.flowIn + 30.3 : undefined, crit: p.flowIn != null ? p.flowIn + 56.8 : undefined, tooltip: "Return flow. Sustained Out > In suggests influx (kick)." },
    { label: "Flow Δ (Out − In)", key: "flowDelta", unit: "L/min", min: -60, max: 200, warn: 30.3, crit: 56.8, tooltip: "Display thresholds correspond to the detection engine limits of 8 and 15 GPM. Confirm against the live well state and approved procedure." },
    { label: "Standpipe Pressure", key: "spp", unit: "bar", min: 0, max: 350, dec: 1, tooltip: "Pressure in the drill string. Interpret against the well-specific hydraulic programme and recent trend; no universal alarm limit is applied here." },
    { label: "ECD", key: "ecd", unit: "SG", min: 1.0, max: 2.0, dec: 2, tooltip: "Equivalent Circulating Density. Compare with the well-specific pore-pressure / fracture-gradient window; no universal alarm limit is applied." },
    { label: "Gas Flow Out", key: "gas", unit: "L/min", min: 0, max: 500, warn: 150, crit: 300, dec: 0, tooltip: "Gas in returns. The display thresholds mirror the current detection rule; verify sensor units, calibration and operating context." },
    { label: "ROP", key: "rop", unit: "m/h", min: 0, max: 60, tooltip: "Rate of penetration. Interpret against formation, bit, operating mode and the well programme." },
    { label: "Weight on Bit", key: "wob", unit: "kN", min: 0, max: 300, tooltip: "Axial force applied on the bit. Compare with the bit and drilling programme." },
    { label: "Surface RPM", key: "rpm", unit: "rpm", min: 0, max: 250, dec: 0, tooltip: "Top-drive rotary speed. Interpret against the selected BHA, bit and operating programme." },
    { label: "Surface Torque", key: "torque", unit: "kNm", min: 0, max: 50, dec: 1, tooltip: "Rotational resistance on the drill string. Compare with the well baseline and torque / drag model." },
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
          <details className="rounded-xl border border-border bg-card">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-foreground">Simulation controls and setpoints <span className="ml-2 text-xs font-normal text-muted-foreground">Open when you need to adjust a simulation</span></summary>
            <div className="border-t border-border p-4"><SetpointsPanel /></div>
          </details>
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
                  "border-primary/20 bg-primary/[0.035]"
                )}>
                  <SectionHeader
                    icon={ShieldAlert}
                    title="Well-control screening indicators"
                    subtitle="A screening aid for selected indicators. A threshold crossing is not a diagnosis; no trigger does not establish that the well is safe."
                    color={safetyStatus === "DANGER" ? "text-critical" : safetyStatus === "CAUTION" ? "text-warning" : "text-primary"}
                    badge={<Badge variant="outline" className="text-[10px]">Auto-monitoring L1+L2</Badge>}
                  />
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {[
                      {
                        label: "Flow imbalance",
                        value: flowDelta,
                        unit: "L/min",
                        detail: "Flow out minus flow in. Confirm pump state, sensor quality and operating mode.",
                        state: flowDelta == null ? "Unavailable" : flowDelta >= 56.8 ? "Urgent review" : flowDelta >= 30.3 ? "Review" : "No listed trigger",
                        tone: flowDelta == null ? "neutral" : flowDelta >= 56.8 ? "critical" : flowDelta >= 30.3 ? "warning" : "neutral",
                      },
                      {
                        label: "Active pit volume",
                        value: p.pitVol,
                        unit: "m³",
                        detail: dataHistory.length > 1 && p.pitVol != null && dataHistory.at(-2)?.pitVol != null
                          ? `Change since previous sample: ${(p.pitVol - dataHistory.at(-2).pitVol) >= 0 ? "+" : ""}${(p.pitVol - dataHistory.at(-2).pitVol).toFixed(3)} m³. Check transfers and pump activity.`
                          : "Change unavailable until a previous pit-volume sample is received.",
                        state: "Trend only",
                        tone: "neutral",
                      },
                      {
                        label: "Gas flow out",
                        value: p.gas,
                        unit: "L/min",
                        detail: "Interpret with gas detector calibration, circulation state and return-flow context.",
                        state: p.gas == null ? "Unavailable" : p.gas >= 300 ? "Urgent review" : p.gas >= 150 ? "Review" : "No listed trigger",
                        tone: p.gas == null ? "neutral" : p.gas >= 300 ? "critical" : p.gas >= 150 ? "warning" : "neutral",
                      },
                    ].map((item) => (
                      <div key={item.label} className="rounded-xl border border-border bg-background p-4">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{item.label}</p>
                          <span className={cn(
                            "rounded-full border px-2 py-1 text-[10px] font-semibold",
                            item.tone === "critical" ? "border-critical/30 bg-critical/5 text-critical" :
                            item.tone === "warning" ? "border-warning/30 bg-warning/5 text-warning" :
                            "border-border bg-secondary/50 text-muted-foreground"
                          )}>{item.state}</span>
                        </div>
                        <p className="mt-3 font-mono text-2xl font-semibold tracking-tight text-foreground">
                          {item.value == null || !Number.isFinite(Number(item.value)) ? "—" : Number(item.value).toFixed(item.label === "Active pit volume" ? 2 : 1)}
                          <span className="ml-1.5 text-xs font-medium text-muted-foreground">{item.unit}</span>
                        </p>
                        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Key parameters grid — most important 8 */}
                <div className="rounded-xl border border-border bg-card p-5">
                  <SectionHeader
                    icon={Activity}
                    title="Key Drilling Parameters"
                    subtitle="Latest values from the connected source; channels not supplied by the source remain unavailable."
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

              </div>
            )}

            {/* ── ALL GAUGES TAB ───────────────────────────── */}
            {activeView === "gauges" && (
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 flex items-start gap-2">
                  <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-muted-foreground">
                    Hover the <Info className="w-3 h-3 inline mx-0.5" /> icon on any gauge to learn what that parameter means.
                    Only parameters with configured screening thresholds are colour-coded. Compare other readings with the well-specific operating programme.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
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
              <div className="space-y-4">
                <div className="rounded-lg border border-primary/15 bg-primary/[0.035] p-3 text-xs leading-relaxed text-muted-foreground">
                  Review only the channels supplied by the connected source. Missing channels remain unavailable; depth profiles are shown only when the source provides a usable depth axis.
                </div>
                <MultiTagChart dataHistory={dataHistory} />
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
