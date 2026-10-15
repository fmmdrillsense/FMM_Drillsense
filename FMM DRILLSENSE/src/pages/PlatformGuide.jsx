import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen, ChevronRight, ChevronDown, Activity, Gauge, ShieldAlert, BarChart2,
  TrendingUp, Settings, Brain, AlertOctagon, Wifi, Play,
  MousePointer, Eye, Sliders, CheckSquare, Bell, Info, ArrowRight,
  Zap, Map, Clock, Wind
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AVAILABLE_TAGS } from "@/components/monitor/MultiTagChart";

// ── Collapsible section ────────────────────────────────────────────────
function GuideSection({ id, icon: Icon, title, badge, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section id={id} className="rounded-2xl border border-border bg-card overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-6 py-4 text-left hover:bg-secondary/30 transition-colors"
      >
        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-primary/10 flex-shrink-0">
          <Icon className="w-5 h-5 text-primary" />
        </div>
        <span className="flex-1 text-base font-bold text-foreground">{title}</span>
        {badge && (
          <Badge className="bg-critical/20 text-critical border-critical/30 text-[10px] mr-2">{badge}</Badge>
        )}
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform flex-shrink-0", open && "rotate-180")} />
      </button>
      {open && (
        <div className="px-6 pb-6 pt-2 space-y-4 border-t border-border/50">
          {children}
        </div>
      )}
    </section>
  );
}

// ── Step card ─────────────────────────────────────────────────────────
function Step({ number, title, description, tip }) {
  return (
    <div className="flex gap-4">
      <div className="w-8 h-8 rounded-full bg-primary/20 text-primary font-bold text-sm flex items-center justify-center flex-shrink-0 mt-0.5">
        {number}
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground mt-0.5 leading-relaxed">{description}</p>
        {tip && (
          <div className="mt-2 flex items-start gap-1.5 text-[11px] text-primary bg-primary/5 border border-primary/15 rounded-lg px-3 py-2">
            <Info className="w-3 h-3 flex-shrink-0 mt-0.5" />
            {tip}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Parameter explanation card ─────────────────────────────────────────
function ParamCard({ name, unit, normal, warning, meaning, kickIndicator }) {
  return (
    <div className="rounded-xl border border-border bg-secondary/20 p-4">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <p className="text-sm font-bold text-foreground">{name}</p>
          <p className="text-[11px] text-muted-foreground font-mono">{unit}</p>
        </div>
        {kickIndicator && (
          <Badge className="bg-critical/20 text-critical border-critical/30 text-[10px]">Kick Indicator</Badge>
        )}
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed mb-3">{meaning}</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-success/5 border border-success/20 px-3 py-2">
          <p className="text-[10px] font-bold text-success uppercase">Normal Range</p>
          <p className="text-xs text-muted-foreground mt-0.5">{normal}</p>
        </div>
        <div className="rounded-lg bg-warning/5 border border-warning/20 px-3 py-2">
          <p className="text-[10px] font-bold text-warning uppercase">Watch When</p>
          <p className="text-xs text-muted-foreground mt-0.5">{warning}</p>
        </div>
      </div>
    </div>
  );
}

// ── Sidebar nav item ───────────────────────────────────────────────────
function NavItem({ id, icon: Icon, label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-left transition-all",
        active ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
      )}
    >
      <Icon className="w-4 h-4 flex-shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );
}

const SECTIONS = [
  { id: "getting-started", label: "Getting Started", icon: Play },
  { id: "live-monitor",    label: "Live Monitor",    icon: Activity },
  { id: "parameters",      label: "Drilling Parameters", icon: Gauge },
  { id: "kick-detection",  label: "Kick Detection",  icon: ShieldAlert },
  { id: "well-control",    label: "Well Control",    icon: AlertOctagon },
  { id: "ai-risk",         label: "AI Risk Center",  icon: Brain },
  { id: "analytics",       label: "Analytics",       icon: BarChart2 },
  { id: "optimization",    label: "Optimization",    icon: TrendingUp },
  { id: "ai-copilot",      label: "AI Copilot",      icon: Zap },
  { id: "settings",        label: "Settings",        icon: Settings },
];

export default function PlatformGuide() {
  const [activeSection, setActiveSection] = useState("getting-started");

  const scrollTo = (id) => {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="flex gap-6 min-h-screen">

      {/* ── Sticky sidebar nav ─────────────────────────── */}
      <aside className="hidden lg:block w-52 flex-shrink-0">
        <div className="sticky top-4 rounded-xl border border-border bg-card p-3 space-y-1">
          <div className="flex items-center gap-2 px-3 py-2 mb-2 border-b border-border">
            <BookOpen className="w-4 h-4 text-primary" />
            <p className="text-sm font-bold text-foreground">Guide</p>
          </div>
          {SECTIONS.map(s => (
            <NavItem key={s.id} id={s.id} icon={s.icon} label={s.label}
              active={activeSection === s.id} onClick={() => scrollTo(s.id)} />
          ))}
        </div>
      </aside>

      {/* ── Content ────────────────────────────────────── */}
      <div className="flex-1 min-w-0 space-y-3 pb-20">

        {/* Hero */}
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-7 mb-5">
          <div className="flex items-center gap-3 mb-2">
            <BookOpen className="w-6 h-6 text-primary" />
            <h1 className="text-xl font-bold text-foreground">DrillSense Platform Guide</h1>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
            Everything you need to know to use DrillSense — from connecting your first data source 
            to reading gauges, understanding alerts, and responding to emergencies.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {SECTIONS.slice(0, 5).map(s => (
              <button key={s.id} onClick={() => scrollTo(s.id)}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border border-primary/20 bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
                <s.icon className="w-3 h-3" /> {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── GETTING STARTED ─────────────────────────── */}
        <GuideSection id="getting-started" icon={Play} title="Getting Started — First Steps" defaultOpen>
          <p className="text-sm text-muted-foreground leading-relaxed">
            DrillSense connects to a live drilling data source and shows you what is happening in the well right now.
          </p>
          <div className="space-y-5 pt-1">
            <Step number="1" title="Go to the Live Monitor page"
              description='Click "Live Monitor" in the left sidebar — your main screen for watching live drilling data.'
              tip="The sidebar on the left has icons with labels for every section of the platform."
            />
            <Step number="2" title="Connect a data source"
              description='Click the dropdown to select your source (usually OpenLab), enter your API key, and click "Test Connection" to verify it works.'
              tip="Your OpenLab API key can be found at live.openlab.app under your profile, or by running: import openlab; openlab.login()"
            />
            <Step number="3" title="Start a simulation in OpenLab"
              description="Go to live.openlab.app, start a simulation, then return — DrillSense will auto-detect it and begin showing data."
            />
            <Step number="4" title="Data begins flowing"
              description='All pages will come alive. Numbers update every second on the Live Monitor. The status bar shows "NORMAL OPERATIONS" when everything looks safe.'
              tip="If any page shows a 'Connect Data Source' screen, start from the Live Monitor to connect first."
            />
            <Step number="5" title="Explore the platform"
              description="Navigate the sidebar: AI Risk Center shows safety scores, Analytics shows trends, Well Control has emergency procedures, and AI Copilot answers your questions."
            />
          </div>
        </GuideSection>

        {/* ── LIVE MONITOR ────────────────────────────── */}
        <GuideSection id="live-monitor" icon={Activity} title="Live Monitor — Your Main Dashboard">
          <p className="text-sm text-muted-foreground leading-relaxed">
            The Live Monitor is the heart of DrillSense. It shows real-time drilling data with automatic safety monitoring and kick detection.
          </p>
          <div className="space-y-3 pt-1">
            <div className="rounded-xl border border-border bg-secondary/20 p-4">
              <p className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                <Wifi className="w-4 h-4 text-primary" /> Status Bar States
              </p>
              <div className="space-y-2">
                {[
                  { color: "bg-muted-foreground", label: "OFFLINE", desc: "No data source connected. Go to Step 1 (Connect)." },
                  { color: "bg-success", label: "NORMAL OPERATIONS", desc: "All parameters in normal range." },
                  { color: "bg-warning", label: "CAUTION — MONITOR CLOSELY", desc: "One or more values are elevated. No emergency yet." },
                  { color: "bg-critical animate-pulse", label: "KICK RISK — TAKE ACTION NOW", desc: "Critical readings detected. Check kick detection immediately." },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <span className={cn("w-3 h-3 rounded-full mt-1 flex-shrink-0", item.color)} />
                    <div>
                      <span className="text-xs font-bold text-foreground">{item.label}: </span>
                      <span className="text-xs text-muted-foreground">{item.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-secondary/20 p-4">
              <p className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                <Eye className="w-4 h-4 text-primary" /> The Three Views
              </p>
              <div className="space-y-3">
                {[
                  { name: "Overview", desc: "Key parameters, kick detection risks, and short trend charts. Best for normal monitoring." },
                  { name: "All Gauges", desc: "Every parameter as an individual gauge. Hover the ⓘ icon for a plain-English explanation." },
                  { name: "Trend Charts", desc: "Line charts over the last few minutes. Great for spotting gradual changes. Dashed red line = warning threshold." },
                ].map((v, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded bg-primary/20 text-primary text-[10px] font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{v.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{v.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </GuideSection>

        {/* ── READING THE LIVE CHARTS ─────────────────────── */}
        <GuideSection id="chart-readouts" icon={TrendingUp} title="Reading the Live Charts (OpenLab-Style Readouts)">
          <p className="text-sm text-muted-foreground leading-relaxed">
            Each chart on the Live Monitor has a black readout strip at the top — same layout OpenLab uses.
            It shows the latest <span className="text-foreground font-semibold">Time</span>, a colored dot
            matching the line, the current numeric value, and the tag label with its unit. Below the line plot,
            the <span className="text-foreground font-semibold">How to read</span> note explains what that channel
            means and which direction is dangerous.
          </p>

          <div className="rounded-xl border border-border bg-black/60 p-3 max-w-sm">
            <div className="text-[11px] text-muted-foreground flex justify-between mb-1">
              <span>Time:</span>
              <span className="font-mono text-primary font-bold">00:03:16</span>
            </div>
            <div className="space-y-0.5 text-[12px] font-mono">
              <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#3b82f6]" /><span className="w-10 text-right">10</span><span>Main pump in (°C)</span></div>
              <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#a855f7]" /><span className="w-10 text-right">20</span><span>Fluid out (°C)</span></div>
              <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" /><span className="w-10 text-right">70.3</span><span>MWD annulus (°C)</span></div>
              <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#ec4899]" /><span className="w-10 text-right">68.8</span><span>MWD string (°C)</span></div>
            </div>
            <p className="text-[10px] text-muted-foreground mt-2">↑ This is the exact readout style mirrored on every DrillSense chart.</p>
          </div>

          <p className="text-sm font-semibold text-foreground pt-2">What every channel means</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {AVAILABLE_TAGS.filter((t) => t.interp).map((t) => (
              <div key={t.key} className="rounded-lg border border-border bg-secondary/15 p-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: t.color }} />
                  <span className="text-xs font-bold text-foreground">{t.label}</span>
                  <span className="text-[10px] text-muted-foreground">({t.unit})</span>
                  <span className="ml-auto text-[9px] uppercase tracking-wider text-muted-foreground">{t.group}</span>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">{t.interp}</p>
              </div>
            ))}
          </div>
        </GuideSection>

        {/* ── PARAMETERS ──────────────────────────────── */}
        <GuideSection id="parameters" icon={Gauge} title="Drilling Parameters — What Each Number Means">
          <p className="text-sm text-muted-foreground leading-relaxed">
            These are the main numbers you will see on the Live Monitor and other pages.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <ParamCard name="Flow In (Pump Rate)" unit="GPM"
              meaning="Drilling mud being pumped into the wellbore. This is the flow you intentionally create."
              normal="400–600 GPM depending on hole size"
              warning="Sudden drops (pump issue) or unexplained increases"
            />
            <ParamCard name="Flow Out (Return Flow)" unit="GPM"
              meaning="Fluid coming back out of the well. If significantly HIGHER than Flow In, something is entering the wellbore."
              normal="Should match Flow In closely (±5 GPM)"
              warning="8–15 GPM higher than Flow In = possible kick"
              kickIndicator
            />
            <ParamCard name="Flow Δ (Difference)" unit="GPM"
              meaning="Flow Out minus Flow In. A positive number is a primary early warning sign of a kick."
              normal="Between -5 and +5 GPM"
              warning="Above 8 GPM = caution. Above 15 GPM = possible kick"
              kickIndicator
            />
            <ParamCard name="Standpipe Pressure (SPP)" unit="PSI"
              meaning="Pressure inside the drill string. Tells if the pump is working and if there are restrictions or washouts."
              normal="Typically 2,000–4,000 PSI"
              warning="Sudden DROP = washout/broken pipe. Sudden RISE = blockage/bit plugged"
            />
            <ParamCard name="ECD" unit="ppg"
              meaning="Effective mud weight while pumps run. Must stay between two limits: heavy enough to stop influx, light enough not to fracture rock."
              normal="Usually 10–14.5 ppg"
              warning="Above 14.5–15 ppg = fracture risk. Below pore pressure = kick risk"
            />
            <ParamCard name="Pit Volume" unit="bbl"
              meaning="Total mud in surface pits/tanks. A sudden INCREASE means fluid is entering the well from the formation."
              normal="Should stay stable (±5 bbl) while drilling"
              warning="Increase of more than 10 bbl = likely kick"
              kickIndicator
            />
            <ParamCard name="Total Gas" unit="Gas Units"
              meaning="Gas detected in returning mud. Background gas is normal; significant spikes indicate a gas zone or kick."
              normal="Background: 0–50 units"
              warning="Above 150 = watch closely. Above 300 = possible kick"
              kickIndicator
            />
            <ParamCard name="WOB (Weight on Bit)" unit="klbs"
              meaning="Force pushed down onto the drill bit. More weight = faster drilling, but too much damages the bit."
              normal="Typically 10–40 klbs"
              warning="Above 50 klbs = risk of bit damage or stuck pipe"
            />
            <ParamCard name="RPM (Rotary Speed)" unit="rpm"
              meaning="How fast the drill string spins. Controls drilling speed combined with WOB."
              normal="50–200 RPM"
              warning="Above 200 RPM = vibration damage risk"
            />
            <ParamCard name="Torque" unit="kft-lb"
              meaning="Rotational force needed to turn the drill string. High torque = resistance from tight formations or cuttings buildup."
              normal="Typically 5–18 kft-lb"
              warning="Above 18 = high. Above 22 = critical — risk of twist-off"
            />
            <ParamCard name="ROP (Rate of Penetration)" unit="ft/hr"
              meaning="How fast the bit cuts through rock. A sudden increase can mean a softer zone or a gas/fluid influx."
              normal="10–100+ ft/hr depending on formation"
              warning="Sudden unexplained increase = monitor other kick indicators"
            />
            <ParamCard name="Hook Load" unit="klbs"
              meaning="Weight hanging from the hook — drill string, BHA, and bit. A sudden drop can indicate stuck pipe."
              normal="Increases as you drill deeper"
              warning="Sudden drop without picking up = possible stuck pipe"
            />
          </div>
        </GuideSection>

        {/* ── KICK DETECTION ──────────────────────────── */}
        <GuideSection id="kick-detection" icon={ShieldAlert} title="Kick Detection — What is a Kick and Why It Matters" badge="Safety Critical">
          <div className="p-4 rounded-xl border border-critical/30 bg-critical/5">
            <p className="text-sm font-bold text-critical mb-1.5">What is a well kick?</p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              A <strong className="text-foreground">kick</strong> happens when formation pressure is higher than the mud column pressure, 
              causing formation fluids to enter the wellbore. If not controlled, it can become a 
              <strong className="text-foreground"> blowout</strong> — an uncontrolled, extremely dangerous release of fluids.
            </p>
          </div>
          <div className="space-y-3 pt-1">
            <p className="text-sm font-bold text-foreground">DrillSense watches these three signs automatically:</p>
            {[
              { icon: "💧", name: "Flow Imbalance", desc: "More fluid coming out than going in. Even a small consistent positive difference is significant.", threshold: "Alert at 8+ GPM difference" },
              { icon: "🛢️", name: "Pit Volume Gain", desc: "Mud pits increasing while drilling — extra fluid from the formation has to go somewhere.", threshold: "Alert when pits gain 10+ barrels" },
              { icon: "💨", name: "Gas Influx", desc: "Gas spikes or sustained increase in returning mud indicate drilling through a gas zone or active kick.", threshold: "Alert at 150+ gas units" },
            ].map((item, i) => (
              <div key={i} className="rounded-xl border border-border bg-secondary/20 p-4 flex items-start gap-4">
                <span className="text-2xl">{item.icon}</span>
                <div>
                  <p className="text-sm font-bold text-foreground">{item.name}</p>
                  <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{item.desc}</p>
                  <Badge variant="outline" className="mt-2 text-[10px] text-critical border-critical/30">{item.threshold}</Badge>
                </div>
              </div>
            ))}
          </div>
          <div className="p-4 rounded-xl border border-warning/30 bg-warning/5">
            <p className="text-sm font-bold text-warning mb-1.5">What to do if you see a kick alert</p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Go immediately to the{" "}
              <Link to="/well-control" className="text-primary font-medium hover:underline">Well Control Center</Link>{" "}
              and follow the Emergency Checklist. The first step is always to{" "}
              <strong className="text-foreground">stop drilling and perform a flow check</strong>.
            </p>
          </div>
        </GuideSection>

        {/* ── WELL CONTROL ────────────────────────────── */}
        <GuideSection id="well-control" icon={AlertOctagon} title="Well Control Center — Emergency Procedures">
          <p className="text-sm text-muted-foreground leading-relaxed">
            Step-by-step checklists, live well data, progress tracking, and kill method procedures.
          </p>
          <div className="space-y-3 pt-1">
            {[
              { tab: "Live Well Status", icon: Activity, desc: "All live drilling parameters, active alerts, and emergency contacts. Use to quickly assess current well state." },
              { tab: "Drilling Controls", icon: Sliders, desc: "Adjust target WOB, RPM, Flow Rate, and Mud Weight using sliders. Plan parameter changes and see impact in OpenLab." },
              { tab: "Emergency Checklist", icon: CheckSquare, desc: "Click-through checklist for immediate actions, documentation, and notification requirements. Timer shows session duration." },
              { tab: "Kill Methods", icon: Wind, desc: "Reference for Driller's Method, Engineer's Method, and Volumetric Method — steps, advantages, and challenges, with live data relevant to kill calculations." },
            ].map((item, i) => (
              <div key={i} className="rounded-xl border border-border bg-secondary/20 p-4">
                <p className="text-sm font-bold text-foreground mb-1 flex items-center gap-2">
                  <item.icon className="w-4 h-4 text-primary" /> Tab: "{item.tab}"
                </p>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </GuideSection>

        {/* ── AI RISK CENTER ───────────────────────────── */}
        <GuideSection id="ai-risk" icon={Brain} title="AI Risk Center — Automated Safety Scoring">
          <p className="text-sm text-muted-foreground leading-relaxed">
            Machine learning calculates risk scores for six drilling hazard categories in real time.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {[
              { name: "Kick Risk", desc: "Probability of wellbore influx based on flow imbalance, pit volume, and gas readings." },
              { name: "Lost Circulation", desc: "Risk of drilling fluid escaping into formation fractures." },
              { name: "Stuck Pipe", desc: "Likelihood the drill string becomes immovable, based on torque and drag patterns." },
              { name: "Hole Instability", desc: "Risk of the wellbore wall collapsing around the drill string." },
              { name: "Pressure Imbalance", desc: "How well mud weight is balanced against formation pressure." },
              { name: "Bit Dysfunction", desc: "Signs of abnormal bit behavior like bit bouncing, whirl, or stick-slip." },
            ].map((item, i) => (
              <div key={i} className="rounded-lg border border-border bg-secondary/20 p-3">
                <p className="text-sm font-bold text-foreground">{item.name}</p>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
          <div className="p-4 rounded-xl border border-primary/20 bg-primary/5">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong className="text-foreground">How to use it:</strong> Look at the overall health score (0–100). 
              Above 80 is good. Below 50 means multiple risks are elevated. 
              Click "Run AI Analysis" for a plain-English breakdown and recommended actions.
            </p>
          </div>
        </GuideSection>

        {/* ── ANALYTICS ───────────────────────────────── */}
        <GuideSection id="analytics" icon={BarChart2} title="Analytics & Historical Analytics">
          <div className="space-y-3 pt-1">
            <div className="rounded-xl border border-border bg-secondary/20 p-4">
              <p className="text-sm font-bold text-foreground mb-1">Analytics</p>
              <p className="text-sm text-muted-foreground leading-relaxed">
                AI detection performance — anomalies detected, false alarm rates, confidence scores, and alert type breakdown. 
                Useful for understanding how the monitoring system is performing.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-secondary/20 p-4">
              <p className="text-sm font-bold text-foreground mb-1">Historical Analytics</p>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Longer-term data: non-productive time (NPT) analysis, ROP trends, well performance comparison, 
                and incident history. Spot patterns that could improve future drilling.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-warning/5 border border-warning/20">
              <p className="text-xs text-warning flex items-start gap-1.5">
                <Info className="w-3 h-3 flex-shrink-0 mt-0.5" />
                Both analytics pages require a live API connection. Connect from the Live Monitor first.
              </p>
            </div>
          </div>
        </GuideSection>

        {/* ── OPTIMIZATION ────────────────────────────── */}
        <GuideSection id="optimization" icon={TrendingUp} title="Optimization — AI Drilling Recommendations">
          <p className="text-sm text-muted-foreground leading-relaxed">
            AI-generated recommendations for improving drilling efficiency. Each recommendation includes:
          </p>
          <div className="space-y-1 pt-1">
            {[
              { label: "What to change", desc: "The specific parameter or action (e.g., increase WOB from 25 to 30 klbs)." },
              { label: "Why", desc: "The reason behind the recommendation, like improving ROP or reducing torque." },
              { label: "Expected improvement", desc: "Quantified benefit, e.g. '15% faster penetration rate'." },
              { label: "Risk level", desc: "Low, Moderate, or High risk." },
              { label: "AI confidence", desc: "How certain the AI is (0–100%). Higher = more reliable." },
            ].map((item, i) => (
              <div key={i} className="flex gap-3 py-2.5 border-b border-border/30 last:border-0">
                <ArrowRight className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                <div>
                  <span className="text-sm font-semibold text-foreground">{item.label}: </span>
                  <span className="text-sm text-muted-foreground">{item.desc}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed pt-1">
            Use tabs to filter: <strong className="text-foreground">Pending</strong>, <strong className="text-foreground">Approved</strong>, <strong className="text-foreground">Applied</strong>, <strong className="text-foreground">Rejected</strong>.
          </p>
        </GuideSection>

        {/* ── AI COPILOT ──────────────────────────────── */}
        <GuideSection id="ai-copilot" icon={Zap} title="AI Copilot — Ask Anything About Your Well">
          <p className="text-sm text-muted-foreground leading-relaxed">
            A chat interface powered by an AI specialized in drilling engineering and well control. Ask anything in plain English.
          </p>
          <div className="space-y-2 pt-1">
            <p className="text-sm font-bold text-foreground">Example questions to try:</p>
            {[
              "What does an ECD of 15.1 ppg mean for my current well?",
              "My flow delta is at 12 GPM. Should I be worried?",
              "Explain the difference between the Driller's Method and Engineer's Method.",
              "What are signs that I might have stuck pipe?",
              "How do I calculate kill mud weight?",
            ].map((q, i) => (
              <div key={i} className="flex items-start gap-2.5 p-3 rounded-lg bg-secondary/30 border border-border/50">
                <MousePointer className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
                <p className="text-sm text-muted-foreground italic">"{q}"</p>
              </div>
            ))}
          </div>
          <div className="p-3 rounded-lg bg-critical/5 border border-critical/20">
            <p className="text-xs text-muted-foreground flex items-start gap-1.5">
              <AlertOctagon className="w-3 h-3 text-critical flex-shrink-0 mt-0.5" />
              <span>
                <strong className="text-critical">Important:</strong> The AI Copilot provides engineering guidance only — 
                it does not replace a qualified well control specialist.
              </span>
            </p>
          </div>
        </GuideSection>

        {/* ── SETTINGS ────────────────────────────────── */}
        <GuideSection id="settings" icon={Settings} title="Settings — Configure Thresholds and Alerts">
          <p className="text-sm text-muted-foreground leading-relaxed">
            Customize the platform to match your specific well and formation conditions.
          </p>
          <div className="space-y-3 pt-1">
            {[
              { name: "Alert Thresholds", desc: "Set values at which the system triggers warnings. Adjust to your actual well conditions to reduce false alarms." },
              { name: "AI Configuration", desc: "Toggle anomaly detection, adjust confidence thresholds, and choose the AI model for analysis." },
              { name: "Data Integration", desc: "Configure WITSML server settings, OpenLab parameters, and data refresh intervals." },
              { name: "Security", desc: "Enable two-factor authentication and audit logging for compliance." },
            ].map((item, i) => (
              <div key={i} className="rounded-xl border border-border bg-secondary/20 p-4">
                <p className="text-sm font-bold text-foreground mb-1">{item.name}</p>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </GuideSection>

        {/* ── Quick Navigation ─────────────────────────── */}
        <div className="rounded-2xl border border-border bg-card p-6">
          <h2 className="text-base font-bold text-foreground mb-4 flex items-center gap-2">
            <Map className="w-5 h-5 text-primary" /> Quick Navigation
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {[
              { path: "/",          label: "Dashboard",    icon: Activity },
              { path: "/monitor",   label: "Live Monitor", icon: Wifi },
              { path: "/risk",      label: "AI Risk",      icon: Brain },
              { path: "/well-control", label: "Well Control", icon: ShieldAlert },
              { path: "/alerts",    label: "Alerts",       icon: Bell },
              { path: "/analytics", label: "Analytics",    icon: BarChart2 },
              { path: "/historical",label: "Historical",   icon: Clock },
              { path: "/optimization", label: "Optimization", icon: TrendingUp },
              { path: "/copilot",   label: "AI Copilot",   icon: Zap },
              { path: "/wells",     label: "Wells",        icon: Map },
              { path: "/settings",  label: "Settings",     icon: Settings },
            ].map(item => (
              <Link key={item.path} to={item.path}
                className="flex items-center gap-2 p-3 rounded-xl border border-border bg-secondary/30 hover:bg-secondary/60 hover:border-primary/30 transition-all group">
                <item.icon className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">{item.label}</span>
                <ChevronRight className="w-3 h-3 text-muted-foreground/40 ml-auto" />
              </Link>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}