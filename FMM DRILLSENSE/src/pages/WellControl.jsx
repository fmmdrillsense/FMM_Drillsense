const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import NoConnectionGate from "@/components/NoConnectionGate";

import { useLiveData } from "@/lib/LiveDataContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  ShieldAlert, Clock, CheckCircle, Bell, Phone, Radio,
  ClipboardList, AlertTriangle, Sliders, TrendingUp,
  Wind, Activity, ShieldCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import GuidedKickPrevention from "@/components/wellcontrol/GuidedKickPrevention";
import SetpointsPanel from "@/components/monitor/SetpointsPanel";


// ── Well control emergency checklist ──────────────────────────────────
const WC_PROCEDURES = [
  {
    phase: "IMMEDIATE ACTIONS",
    color: "text-critical",
    bg: "bg-critical/10",
    border: "border-critical/30",
    steps: [
      { id: "wc1", text: "Alert drilling supervisor and company man", critical: true },
      { id: "wc2", text: "Stop rotary and pick up off bottom", critical: true },
      { id: "wc3", text: "Perform flow check (minimum 3 minutes)", critical: true },
      { id: "wc4", text: "If flow confirmed — shut in well immediately", critical: true },
      { id: "wc5", text: "Close annular preventer or pipe rams", critical: true },
      { id: "wc6", text: "Shut in pump and record SIDPP and SICP", critical: true },
    ],
  },
  {
    phase: "DOCUMENTATION",
    color: "text-warning",
    bg: "bg-warning/5",
    border: "border-warning/20",
    steps: [
      { id: "wc7", text: "Record time of shut-in" },
      { id: "wc8", text: "Record bit depth and hole depth" },
      { id: "wc9", text: "Record mud weight in and out" },
      { id: "wc10", text: "Record pit gain volume (barrels)" },
      { id: "wc11", text: "Record SIDPP (Shut-in Drill Pipe Pressure)" },
      { id: "wc12", text: "Record SICP (Shut-in Casing Pressure)" },
    ],
  },
  {
    phase: "NOTIFICATIONS",
    color: "text-primary",
    bg: "bg-primary/5",
    border: "border-primary/20",
    steps: [
      { id: "wc13", text: "Notify Company Representative" },
      { id: "wc14", text: "Notify Well Control Supervisor" },
      { id: "wc15", text: "Notify Offshore Installation Manager (OIM)" },
      { id: "wc16", text: "Notify Mud Logging Unit" },
      { id: "wc17", text: "Complete Well Control Report" },
      { id: "wc18", text: "Initiate Emergency Response Plan if required" },
    ],
  },
];

const KILL_METHODS = [
  {
    name: "Driller's Method",
    description: "Two-circulation method. First circulation kills the influx with original mud. Second circulation brings kill weight mud to surface.",
    steps: ["Calculate kill mud weight", "1st circulation with original mud", "Wait and weight kill mud", "2nd circulation with kill mud"],
    pros: ["Faster to start", "Simpler calculations", "Well known method"],
    cons: ["Higher surface pressures", "Two full circulations"],
  },
  {
    name: "Engineer's Method",
    description: "Single circulation method. Kill weight mud is pumped simultaneously as influx is circulated out.",
    steps: ["Calculate kill mud weight", "Prepare kill mud", "Single circulation with kill mud", "Monitor pressures throughout"],
    pros: ["Lower surface pressures", "Single circulation", "Less time"],
    cons: ["Complex calculations", "Requires more preparation"],
  },
  {
    name: "Volumetric Method",
    description: "Used when pipe is off bottom or unable to circulate. Bleed and add method to lubricate influx to surface.",
    steps: ["Calculate safe pressure increments", "Lubricate weighted pill", "Bleed gas volume", "Repeat until influx at surface"],
    pros: ["Works without circulation", "Applicable when pipe is stuck"],
    cons: ["Very slow process", "Complex management"],
  },
];

// ── Live Stat display ──────────────────────────────────────────────────
function LiveStat({ label, value, unit, warn, crit }) {
  const isC = crit && value >= crit;
  const isW = warn && value >= warn && !isC;
  return (
    <div className={cn(
      "rounded-lg p-3 border",
      isC ? "border-critical/40 bg-critical/10" : isW ? "border-warning/30 bg-warning/5" : "border-border bg-secondary/30"
    )}>
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
      <p className={cn("text-xl font-bold font-mono", isC ? "text-critical" : isW ? "text-warning" : "text-foreground")}>
        {value != null ? Number(value).toFixed(1) : <span className="text-muted-foreground/40 text-base">—</span>}
        <span className="text-xs font-normal text-muted-foreground ml-1">{unit}</span>
      </p>
    </div>
  );
}

// ── Drilling control slider ────────────────────────────────────────────
function DrillingControl({ label, description, value, onChange, min, max, step, unit, color = "primary" }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-foreground">{label}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">{description}</p>
        </div>
        <div className="text-right flex-shrink-0">
          <span className={cn("text-xl font-bold font-mono", `text-${color}`)}>{value}</span>
          <span className="text-xs text-muted-foreground ml-1">{unit}</span>
        </div>
      </div>
      <Slider
        value={[value]}
        onValueChange={([v]) => onChange(v)}
        min={min} max={max} step={step}
        className="w-full"
      />
      <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
        <span>{min} {unit}</span>
        <span>{max} {unit}</span>
      </div>
    </div>
  );
}

export default function WellControl() {
  const { liveData, connection, isLive } = useLiveData();
  const [completedSteps, setCompletedSteps] = useState({});
  const [selectedWell, setSelectedWell] = useState("");
  const [selectedMethod, setSelectedMethod] = useState("Driller's Method");
  const [incidentTime] = useState(new Date());
  const [elapsed, setElapsed] = useState(0);
  const [activeTab, setActiveTab] = useState("live"); // live | emergency | kill

  // Drilling controls state — initialized from live data if available
  const [controls, setControls] = useState({
    wob: 20,
    rpm: 120,
    flowRate: 500,
    mudWeight: 12.0,
    rop: 30,
  });

  // Sync initial control values from live data once it arrives
  useEffect(() => {
    if (liveData && !controls._synced) {
      setControls(prev => ({
        ...prev,
        wob: liveData.wob ?? prev.wob,
        rpm: liveData.rpm ?? prev.rpm,
        flowRate: liveData.flowIn ?? prev.flowRate,
        mudWeight: liveData.mudWeightIn ?? prev.mudWeight,
        rop: liveData.rop ?? prev.rop,
        _synced: true,
      }));
    }
  }, [liveData]);

  const { data: wells = [] } = useQuery({
    queryKey: ["wells"],
    queryFn: () => db.entities.Well.list("-created_date", 50),
    initialData: [],
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ["alerts-active-wc"],
    queryFn: () => db.entities.Alert.filter({ status: "active" }, "-created_date", 20),
    refetchInterval: 5000,
    initialData: [],
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - incidentTime.getTime()) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [incidentTime]);

  const toggleStep = (id) => setCompletedSteps(prev => ({ ...prev, [id]: !prev[id] }));

  const totalSteps = WC_PROCEDURES.reduce((acc, p) => acc + p.steps.length, 0);
  const completedCount = Object.values(completedSteps).filter(Boolean).length;
  const progress = Math.round((completedCount / totalSteps) * 100);

  const criticalAlerts = alerts.filter(a => a.severity === "critical" || a.severity === "emergency");
  const selectedMethod_ = KILL_METHODS.find(m => m.name === selectedMethod);

  const formatElapsed = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const p = liveData || {};

  return (
    <NoConnectionGate>
      <div className="space-y-5">

        {/* ── Header ─────────────────────────────────────────── */}
        <div className="rounded-xl border border-critical/30 bg-critical/5 p-5">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-critical/20 flex items-center justify-center">
                <ShieldAlert className="w-6 h-6 text-critical" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-critical tracking-tight">Well Control Center</h1>
                <p className="text-sm text-muted-foreground">
                  {isLive ? `Live data from ${connection?.sourceName}` : "Waiting for live data..."} · Emergency procedures & drilling controls
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4 flex-wrap">
              <div className="text-center">
                <div className="text-2xl font-bold font-mono text-critical">{formatElapsed(elapsed)}</div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Session Time</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold font-mono text-foreground">{progress}%</div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Checklist</div>
              </div>
              {criticalAlerts.length > 0 && (
                <Badge className="bg-critical/20 text-critical border-critical/30 animate-pulse">
                  ⚠ {criticalAlerts.length} Critical Alert{criticalAlerts.length > 1 ? "s" : ""}
                </Badge>
              )}
              <Select value={selectedWell} onValueChange={setSelectedWell}>
                <SelectTrigger className="w-44 bg-secondary/50 text-sm">
                  <SelectValue placeholder="Select well..." />
                </SelectTrigger>
                <SelectContent>
                  {wells.map(w => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* ── Tab nav ─────────────────────────────────────────── */}
        <div className="flex gap-2 flex-wrap">
          {[
            { key: "live", label: "Live Well Status", icon: Activity },
            { key: "controls", label: "Manual Controls", icon: Sliders },
            { key: "guided", label: "Guided Kick-Prevention", icon: ShieldCheck },
            { key: "emergency", label: "Emergency Checklist", icon: ShieldAlert },
            { key: "kill", label: "Kill Methods", icon: Wind },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-all",
                activeTab === key
                  ? key === "emergency"
                    ? "bg-critical text-white border-critical"
                    : "bg-primary text-primary-foreground border-primary"
                  : "bg-secondary/50 border-border text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="w-4 h-4" />{label}
            </button>
          ))}
        </div>

        {/* ── GUIDED TAB ──────────────────────────────────────── */}
        {activeTab === "guided" && <GuidedKickPrevention />}


        {/* ── LIVE WELL STATUS TAB ────────────────────────────── */}
        {activeTab === "live" && (
          <div className="space-y-5">
            {/* Live parameter grid from connection */}
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Activity className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">Live Well Parameters</h2>
                {isLive
                  ? <Badge className="bg-success/20 text-success border-success/30 text-[10px] ml-auto">● Live from {connection?.sourceName}</Badge>
                  : <Badge className="bg-warning/20 text-warning border-warning/30 text-[10px] ml-auto">Waiting for data...</Badge>
                }
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                <LiveStat label="Flow In" value={p.flowIn} unit="GPM" />
                <LiveStat label="Flow Out" value={p.flowOut} unit="GPM" warn={(p.flowIn || 0) + 8} crit={(p.flowIn || 0) + 15} />
                <LiveStat label="Flow Δ" value={p.flowDelta} unit="GPM" warn={8} crit={15} />
                <LiveStat label="SPP" value={p.spp} unit="PSI" warn={4000} crit={4200} />
                <LiveStat label="ECD" value={p.ecd} unit="ppg" warn={14.5} crit={15.2} />
                <LiveStat label="Gas" value={p.gas} unit="units" warn={150} crit={300} />
                <LiveStat label="ROP" value={p.rop} unit="ft/hr" />
                <LiveStat label="WOB" value={p.wob} unit="klbs" warn={50} />
                <LiveStat label="RPM" value={p.rpm} unit="rpm" warn={200} />
                <LiveStat label="Torque" value={p.torque} unit="kft-lb" warn={18} crit={22} />
                <LiveStat label="Pit Vol" value={p.pitVol} unit="bbl" crit={330} />
                <LiveStat label="Hook Load" value={p.hookLoad} unit="klbs" />
              </div>
              {liveData && (
                <p className="mt-3 text-[10px] text-muted-foreground font-mono border-t border-border pt-2">
                  Bit Depth: {p.bitDepth?.toFixed(0) ?? "—"} ft &nbsp;|&nbsp;
                  Hole Depth: {p.holeDepth?.toFixed(0) ?? "—"} ft &nbsp;|&nbsp;
                  Mud Wt In: {p.mudWeightIn?.toFixed(2) ?? "—"} ppg &nbsp;|&nbsp;
                  Last update: {liveData.time}
                </p>
              )}
            </div>

            {/* Active alerts from API */}
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Bell className="w-4 h-4 text-critical" />
                <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">Active Alerts from System</h2>
                <Badge className="bg-critical/20 text-critical text-[10px] ml-auto">{criticalAlerts.length} Critical</Badge>
              </div>
              {criticalAlerts.length === 0 ? (
                <div className="text-center py-6 text-success">
                  <CheckCircle className="w-8 h-8 mx-auto mb-2 text-success/50" />
                  <p className="text-sm font-medium">No critical alerts at this time</p>
                  <p className="text-xs text-muted-foreground mt-1">System monitoring all parameters normally</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {criticalAlerts.slice(0, 6).map(alert => (
                    <div key={alert.id} className="p-3 rounded-lg bg-critical/10 border border-critical/20 flex items-start gap-3">
                      <AlertTriangle className="w-4 h-4 text-critical flex-shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-critical">{alert.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{alert.well_name} · {alert.description}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5 font-mono">
                          {alert.created_date ? format(new Date(alert.created_date), "MMM d, HH:mm:ss") : ""}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-[10px] flex-shrink-0 border-critical/30 text-critical">{alert.severity}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Emergency contacts */}
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Phone className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">Emergency Contacts</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { role: "Drilling Supervisor", status: "on-duty", color: "text-success" },
                  { role: "Company Man", status: "standby", color: "text-warning" },
                  { role: "Well Control Specialist", status: "on-duty", color: "text-success" },
                  { role: "OIM / Toolpusher", status: "on-duty", color: "text-success" },
                  { role: "Mud Engineer", status: "off-duty", color: "text-muted-foreground" },
                  { role: "Rig Medic", status: "on-duty", color: "text-success" },
                ].map((c, i) => (
                  <div key={i} className="flex items-center justify-between p-2.5 rounded-lg border border-border/50 bg-secondary/20">
                    <div>
                      <p className="text-sm font-medium text-foreground">{c.role}</p>
                      <p className={cn("text-[10px]", c.color)}>● {c.status}</p>
                    </div>
                    <Button size="sm" variant="outline" className="h-7 text-[10px] px-2.5">
                      <Radio className="w-2.5 h-2.5 mr-1" /> Alert
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── DRILLING CONTROLS TAB ────────────────────────────── */}
        {activeTab === "controls" && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 flex items-start gap-3">
              <Sliders className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-foreground">Drilling Parameter Controls</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  These sliders let you adjust target drilling parameters for the connected simulation.
                  Values are initialized from your live data source ({connection?.sourceName}).
                  Use these to test different scenarios and see how the well responds.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <DrillingControl
                label="Weight on Bit (WOB)"
                description="Force applied on the drill bit. Higher WOB = faster drilling but risk of bit damage or stuck pipe."
                value={controls.wob} onChange={v => setControls(p => ({ ...p, wob: v }))}
                min={0} max={60} step={1} unit="klbs" color="primary"
              />
              <DrillingControl
                label="Rotary Speed (RPM)"
                description="How fast the drill string rotates. Higher RPM with right WOB gives better ROP. Too high can damage the bit."
                value={controls.rpm} onChange={v => setControls(p => ({ ...p, rpm: v }))}
                min={0} max={250} step={5} unit="rpm" color="primary"
              />
              <DrillingControl
                label="Flow Rate (Pump Rate)"
                description="Volume of drilling mud pumped per minute. Affects hole cleaning, ECD, and cuttings transport."
                value={controls.flowRate} onChange={v => setControls(p => ({ ...p, flowRate: v }))}
                min={100} max={900} step={10} unit="GPM" color="primary"
              />
              <DrillingControl
                label="Mud Weight"
                description="Density of the drilling fluid. Must be heavy enough to control formation pressure, but not so heavy it fractures the formation."
                value={controls.mudWeight} onChange={v => setControls(p => ({ ...p, mudWeight: v }))}
                min={7.0} max={18.0} step={0.1} unit="ppg" color="primary"
              />
            </div>

            {/* Calculated implications */}
            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="text-sm font-bold text-foreground mb-4 uppercase tracking-wider flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" /> Current Parameters vs Live Data
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "Set WOB", set: controls.wob, live: p.wob, unit: "klbs" },
                  { label: "Set RPM", set: controls.rpm, live: p.rpm, unit: "rpm" },
                  { label: "Set Flow", set: controls.flowRate, live: p.flowIn, unit: "GPM" },
                  { label: "Set Mud Wt", set: controls.mudWeight, live: p.mudWeightIn, unit: "ppg" },
                ].map((item, i) => {
                  const diff = item.live != null ? (item.set - item.live).toFixed(1) : null;
                  const isUp = diff > 0;
                  return (
                    <div key={i} className="rounded-lg border border-border bg-secondary/20 p-3">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">{item.label}</p>
                      <p className="text-lg font-bold font-mono text-foreground">{item.set} <span className="text-xs font-normal text-muted-foreground">{item.unit}</span></p>
                      {diff !== null && (
                        <p className={cn("text-[10px] font-mono mt-0.5", isUp ? "text-warning" : "text-success")}>
                          {isUp ? "↑" : "↓"} {Math.abs(diff)} from live
                        </p>
                      )}
                      {diff === null && <p className="text-[10px] text-muted-foreground mt-0.5">No live data</p>}
                    </div>
                  );
                })}
              </div>
              <p className="text-[10px] text-muted-foreground mt-4 leading-relaxed">
                <strong className="text-foreground">Note:</strong> Sliders set local targets. Use the panel below to push them to your live OpenLab simulation.
              </p>
            </div>

            {/* Push setpoints directly to the connected source */}
            <SetpointsPanel />
          </div>
        )}


        {/* ── EMERGENCY CHECKLIST TAB ─────────────────────────── */}
        {activeTab === "emergency" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 space-y-4">
              {WC_PROCEDURES.map(proc => (
                <div key={proc.phase} className={cn("rounded-xl border p-5", proc.border, proc.bg)}>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className={cn("text-sm font-bold tracking-wider uppercase", proc.color)}>{proc.phase}</h2>
                    <span className="text-xs text-muted-foreground">
                      {proc.steps.filter(s => completedSteps[s.id]).length}/{proc.steps.length} done
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {proc.steps.map(step => (
                      <div
                        key={step.id}
                        className={cn(
                          "flex items-start gap-3 p-2.5 rounded-lg cursor-pointer transition-colors",
                          completedSteps[step.id] ? "bg-success/10 border border-success/20" : "hover:bg-secondary/50"
                        )}
                        onClick={() => toggleStep(step.id)}
                      >
                        <Checkbox
                          checked={!!completedSteps[step.id]}
                          onCheckedChange={() => toggleStep(step.id)}
                          className="mt-0.5 flex-shrink-0"
                        />
                        <span className={cn(
                          "text-sm flex-1",
                          completedSteps[step.id] ? "line-through text-muted-foreground" : step.critical ? "text-foreground font-medium" : "text-foreground"
                        )}>
                          {step.text}
                        </span>
                        {step.critical && !completedSteps[step.id] && (
                          <Badge variant="outline" className="text-[10px] text-critical border-critical/30 flex-shrink-0">CRITICAL</Badge>
                        )}
                        {completedSteps[step.id] && (
                          <CheckCircle className="w-4 h-4 text-success flex-shrink-0" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Right sidebar: progress */}
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-card p-5">
                <h2 className="text-sm font-bold text-foreground mb-4 uppercase tracking-wider flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-primary" /> Checklist Progress
                </h2>
                <div className="flex items-center gap-4 mb-4">
                  <div className="relative w-20 h-20 flex-shrink-0">
                    <svg viewBox="0 0 64 64" className="w-full h-full">
                      <circle cx="32" cy="32" r="28" fill="none" stroke="hsl(222,30%,14%)" strokeWidth="5" />
                      <circle cx="32" cy="32" r="28" fill="none"
                        stroke={progress >= 100 ? "hsl(160,84%,44%)" : "hsl(210,100%,56%)"}
                        strokeWidth="5" strokeLinecap="round"
                        strokeDasharray={`${progress * 1.76} 176`}
                        transform="rotate(-90 32 32)" />
                      <text x="32" y="36" textAnchor="middle" fontSize="13" fontWeight="bold"
                        fill={progress >= 100 ? "hsl(160,84%,44%)" : "hsl(210,100%,56%)"} fontFamily="monospace">
                        {progress}%
                      </text>
                    </svg>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-foreground">{completedCount} / {totalSteps}</p>
                    <p className="text-xs text-muted-foreground">Steps completed</p>
                    {progress >= 100 && <p className="text-xs text-success font-medium mt-1">✓ All steps done</p>}
                  </div>
                </div>
                <Button className="w-full text-sm" size="sm" disabled={progress < 100}>
                  <CheckCircle className="w-4 h-4 mr-1.5" /> Close Incident
                </Button>
              </div>

              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Clock className="w-4 h-4 text-critical" />
                  <h3 className="text-sm font-bold text-foreground">Session Timer</h3>
                </div>
                <div className="text-3xl font-bold font-mono text-critical">{formatElapsed(elapsed)}</div>
                <p className="text-xs text-muted-foreground mt-1">Time since this session started</p>
              </div>
            </div>
          </div>
        )}

        {/* ── KILL METHODS TAB ──────────────────────────────────── */}
        {activeTab === "kill" && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-border bg-card/50 flex items-start gap-3">
              <Wind className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
              <p className="text-sm text-muted-foreground leading-relaxed">
                A <strong className="text-foreground">kill method</strong> is the procedure used to safely remove an influx (kick) from the wellbore
                and restore pressure control. Select a method below to see the steps and when to use it.
              </p>
            </div>

            <div className="flex gap-2 flex-wrap">
              {KILL_METHODS.map(m => (
                <Button
                  key={m.name}
                  size="sm"
                  variant={selectedMethod === m.name ? "default" : "outline"}
                  onClick={() => setSelectedMethod(m.name)}
                  className="text-sm"
                >
                  {m.name}
                </Button>
              ))}
            </div>

            {selectedMethod_ && (
              <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                <h2 className="text-lg font-bold text-foreground">{selectedMethod_.name}</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">{selectedMethod_.description}</p>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-foreground uppercase tracking-wider">Procedure Steps</p>
                  {selectedMethod_.steps.map((s, i) => (
                    <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg bg-secondary/30 border border-border/50">
                      <span className="w-6 h-6 rounded-full bg-primary/20 text-primary text-center font-bold text-xs flex items-center justify-center flex-shrink-0">{i + 1}</span>
                      <span className="text-sm text-foreground">{s}</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-success/5 border border-success/20">
                    <p className="text-xs font-bold text-success mb-2 uppercase">Advantages</p>
                    {selectedMethod_.pros.map((p, i) => (
                      <p key={i} className="text-sm text-muted-foreground flex items-center gap-2">
                        <span className="text-success">✓</span> {p}
                      </p>
                    ))}
                  </div>
                  <div className="p-4 rounded-lg bg-warning/5 border border-warning/20">
                    <p className="text-xs font-bold text-warning mb-2 uppercase">Considerations / Challenges</p>
                    {selectedMethod_.cons.map((c, i) => (
                      <p key={i} className="text-sm text-muted-foreground flex items-center gap-2">
                        <span className="text-warning">!</span> {c}
                      </p>
                    ))}
                  </div>
                </div>

                {/* Live data relevance */}
                {isLive && (
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                    <p className="text-xs font-bold text-primary mb-2 uppercase">Current Live Readings Relevant to Kill Calculations</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div><p className="text-muted-foreground">Mud Wt In</p><p className="font-mono font-bold">{p.mudWeightIn?.toFixed(2) ?? "—"} ppg</p></div>
                      <div><p className="text-muted-foreground">Mud Wt Out</p><p className="font-mono font-bold">{p.mudWeightOut?.toFixed(2) ?? "—"} ppg</p></div>
                      <div><p className="text-muted-foreground">Bit Depth</p><p className="font-mono font-bold">{p.bitDepth?.toFixed(0) ?? "—"} ft</p></div>
                      <div><p className="text-muted-foreground">ECD</p><p className="font-mono font-bold">{p.ecd?.toFixed(2) ?? "—"} ppg</p></div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

      </div>
    </NoConnectionGate>
  );
}