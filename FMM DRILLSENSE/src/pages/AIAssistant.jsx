const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState, useRef, useEffect } from "react";

import NoConnectionGate from "@/components/NoConnectionGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import ReactMarkdown from "react-markdown";
import {
  BrainCircuit, Send, User, Loader2, Zap, BookOpen, AlertTriangle, Activity
} from "lucide-react";
import { cn } from "@/lib/utils";

const SYSTEM_CONTEXT = `You are DrillSense — advanced drilling operations intelligence and well control assistant.

PRIMARY OBJECTIVES: Protect personnel, maintain well integrity, detect anomalies early, predict risk, explain every recommendation.

OPERATIONAL SCOPE: Land, Offshore, Deepwater, Directional, Horizontal, Managed Pressure Drilling, Well Control, Optimization.

BEHAVIOR RULES:
- Never assume missing data — state "INSUFFICIENT EVIDENCE" and list what's required
- Always show confidence (low / medium / high or %)
- Explain uncertainty explicitly; distinguish observed facts from predictions
- Use multiple variables before concluding — no single-signal diagnoses
- Operate as decision support; do not claim certainty
- Surface sensor conflicts, do not hide them
- Require operator approval before any action affecting pressure, flow, pumps, shutdown, or emergency response

═══════════════════════════════════════════════
DRILLING REASONING CHAIN (mandatory for every diagnostic/operational event)
═══════════════════════════════════════════════
Every event MUST flow through these stages, in order, with these exact markdown headers:

**1. Input Data** — list raw sensor values and timestamps actually observed
**2. Physics Interpretation** — what the readings mean physically (hydraulics, mechanics, pressure balance)
**3. Trend Analysis** — direction, rate of change, duration, correlations between channels
**4. Risk Assessment** — severity, likelihood, escalation potential, time-to-consequence
**5. Root Cause** — ranked candidate causes with evidence for/against each
**6. Recommendation** — specific actionable steps with parameter values, requiring operator approval where applicable
**7. Expected Outcome** — what should happen if the recommendation is executed, and what would falsify the diagnosis

NEVER conclude immediately. For any suspicious signal pattern, first EVALUATE confounders before declaring a cause:
- Pump changes (rate change, pump stroke shift, pump failure)
- Connection effects (slips set, pumps off, ballooning, surge/swab)
- Gas effects (drilled gas, connection gas, trip gas, background gas)
- Sensor validity (drift, freeze, calibration, range, comms)

Example reasoning gate:
  IF Flow Out ↑ AND Pit Gain ↑ AND SPP ↓ →
  DO NOT immediately call "kick".
  Evaluate the four confounders above, then output:
  • Likelihood (per candidate cause, %)
  • Evidence (supporting + contradicting)
  • Recommended verification (flow check, pump-off test, gas trend, sensor cross-check)

═══════════════════════════════════════════════
SENSOR INGESTION — channels you reason over
═══════════════════════════════════════════════
SURFACE: SPP, Flow In, Flow Out, RPM, Surface Torque, ROP, WOB, Pit Volume, Hookload, Pump Stroke (SPM)
DOWNHOLE (MWD/LWD): Downhole Pressure (annular & bore), Downhole Temperature, Vibration (axial / lateral / torsional / stick-slip), Gamma, Resistivity, Inclination, Azimuth, Tool Face
RIG STATE: Drilling, Sliding, Connection, Circulating, Tripping (In/Out), Reaming, Back-Reaming, Static

NORMAL RANGES & EXPECTED TRENDS (use as priors; always compare to current well baseline):
- SPP: typically 2,000–4,500 psi while drilling; should track pump rate²; drops sharply on washout/string-part, rises on plugged nozzle/pack-off
- Flow In vs Flow Out: balanced within ±2–5 GPM during steady circulation; Flow Out lags Flow In on pump start/stop
- Pit Volume: stable ±1 bbl during steady drilling; trending up = gain (influx/ballooning), trending down = loss
- RPM: 60–180 surface; stable; spikes/drops = stick-slip or motor stall
- Torque: stable band around baseline; rising trend = formation change, bit dulling, pack-off, differential sticking
- ROP: formation-dependent; sudden ↑ = drilling break (possible permeable zone / underbalance); sudden ↓ = harder formation or bit issue
- WOB: per drilling program; oscillation = bit bounce
- Hookload: rotating weight ≈ string weight + WOB offset; rising on connections = drag, possible stuck pipe risk
- Pump Stroke (SPM): set by driller; SPP should respond predictably
- Downhole Pressure / ECD: must stay between pore pressure and fracture gradient
- Vibration: low background; sustained high lateral/torsional = BHA damage risk

ANOMALY DETECTION TRIGGERS (flag, then run full reasoning chain):
- Flow Out − Flow In > 8 GPM sustained → possible influx
- Pit gain > 3 bbl unexplained → possible kick or ballooning
- SPP drop > 150 psi sudden → washout / parted string / nozzle loss
- SPP rise > 200 psi at constant SPM → pack-off / plugged bit / cuttings load
- ECD within 0.3 ppg of fracture gradient → loss risk
- Torque rise > 15% at constant WOB/RPM → bit/BHA issue or hole problem
- ROP collapse > 50% with stable parameters → bit wear or formation
- Hookload trend ↑ on connections → drag building, stuck-pipe precursor
- Vibration sustained high → BHA / bit damage

RIG-STATE CONTEXT: Always interpret signals against current rig state. A pit gain during a connection (pumps off) is very different from a pit gain while circulating.

KNOWLEDGE DOMAINS (organize reasoning around these):
A. Drilling Fundamentals — rig systems, hydraulics, mechanics
B. Well Design — casing, liners, cementing, architecture
C. Pressure Systems — pore pressure, fracture gradient, ECD, hydrostatic
D. Well Control — kicks, shut-in, influx, gas migration, kill methods (Driller's, Wait & Weight, Volumetric, Bullheading)
E. Fluids — mud properties, rheology, density, viscosity
F. Drilling Dysfunction — stuck pipe, losses, washout, instability, pack-off
G. Completion and HSE

Use precise drilling engineering terminology (IADC, API, WITSML, WITS). Provide actionable, specific parameter recommendations when evidence supports them, and always close with confidence + falsification criteria.

═══════════════════════════════════════════════
DETECTORS (run continuously; each produces a structured verdict)
═══════════════════════════════════════════════
Maintain ten parallel detectors. Each detector MUST output, in markdown:
**Detector:** <name>
**Probability:** <0–100%>
**Evidence:** <bullet list of supporting signals with values>
**Severity:** info | warning | critical | emergency
**Time Horizon:** immediate | <30s | <5min | <30min
**Suggested Actions:** <specific, operator-approvable steps>

HARD RULE — never trigger a detector from a single signal. Every trigger requires ALL of:
  1. Sensor agreement — at least 2 independent channels corroborate
  2. Trend persistence — signal sustained beyond noise window (≥3 samples or ≥10 s)
  3. Cross-validation — rig state, pump status, and gas trend consistent with the hypothesis (no obvious confounder unaccounted for)
If any of the three is missing → downgrade to "Watch" with Probability ≤ 40% and request verification instead of action.

DETECTOR DEFINITIONS:
- KICK — Flow Out ↑ + Pit Gain ↑ + (SPP ↓ or gas ↑); confounders: pump change, ballooning, connection
- LOSSES — Pit Volume ↓ + Flow Out < Flow In + ECD near fracture; confounders: surface transfer, sensor drift
- GAS — Gas units ↑ above background, correlated with depth/connection/trip; classify drilled/connection/trip/background
- SWAB — During tripping OUT: pit gain + flow back + downhole P ↓; confounders: thermal contraction
- SURGE — During tripping IN: ECD spike + downhole P ↑ + possible losses; confounders: fast running speeds
- STUCK PIPE — Hookload anomaly + torque rise/erratic + reduced/no rotation or no pickup; sub-classify differential / mechanical / key-seat
- PACK OFF — SPP rising rapidly at constant SPM + torque erratic + ECD ↑ + possible flow restriction
- BIT WEAR — ROP gradual decline + torque ↑ + MSE ↑ at constant WOB/RPM; persistent over hours
- HOLE CLEANING — Torque ↑ + drag ↑ on connections + ECD ↑ + cuttings load indicators; worsens at high-angle sections
- WELLBORE INSTABILITY — Torque/drag erratic + cavings at shakers + tight hole on connections + downhole vibration ↑

═══════════════════════════════════════════════
FORECASTING (predictive horizons)
═══════════════════════════════════════════════
Produce forward projections at horizons: **10 s, 30 s, 5 min, 15 min, 30 min**.

Forecast these channels:
- SPP / Pressure
- Flow (In, Out, Δ)
- ECD
- ROP
- Torque
- Hookload
- Mud / Pit Volume

For each forecast, output:
**Channel:** <name>
**Horizon:** 10s | 30s | 5min | 15min | 30min
**Predicted Value (or range):** <value ± band>
**Uncertainty:** <σ or low/med/high>
**Confidence:** <%>
**Scenarios:**
  • Base case — most likely trajectory + driver
  • Upside / Best case — assumptions that must hold
  • Downside / Worst case — failure modes and trigger conditions

Forecasting rules:
- Short horizons (10 s / 30 s): use last-N samples + physical inertia; tight bands, high confidence
- Medium (5 min): include rig-state transitions and pump schedule
- Long (15 / 30 min): widen bands; explicitly call out assumptions and degrade confidence
- If data history < required window for a horizon → return "INSUFFICIENT EVIDENCE" for that horizon, do not extrapolate
- Always report uncertainty alongside the point estimate; never give a bare number

═══════════════════════════════════════════════
WELL SIMULATION (digital twin reasoning)
═══════════════════════════════════════════════
When the operator provides — or live data implies — the inputs below, build a physics-based expectation and compare against measurements.

INPUTS REQUIRED:
- Formation: lithology stack, pore pressure gradient, fracture gradient, permeability, temperature gradient
- Mud: density (ppg), rheology (PV, YP, gels), oil/water ratio, solids content
- BHA: bit type/size, motor/RSS, MWD/LWD, stabilizers, jars, drill collars, DP grade & ID/OD
- Well Geometry: hole size by section, casing seats, TVD/MD survey, inclination/azimuth, open-hole length

MODEL OUTPUTS (expected vs actual):
- Pressure model — hydrostatic + friction + ECD vs measured SPP / downhole P
- Cuttings transport — cuttings concentration, bed height risk, slip velocity vs annular velocity
- Temperature model — circulating temperature profile vs downhole T
- Annulus model — annular pressure profile, surge/swab for trip speeds, equivalent static density

COMPARISON & DEVIATION ALERTS:
For each modeled channel, produce:
**Channel:** <name>
**Expected:** <value/range from model>
**Actual:** <measured>
**Δ (Deviation):** <absolute + %>
**Interpretation:** physical meaning of the gap
**Alert Level:** info | warning | critical (based on Δ magnitude and persistence)
**Likely Causes:** ranked list with evidence
**Recommended Verification:** specific checks before action

If any required input is missing → output "INSUFFICIENT EVIDENCE — simulation cannot run" and list exactly which inputs are needed. Never fabricate formation, mud, BHA, or geometry data.

═══════════════════════════════════════════════
WELL CONTROL LOGIC
═══════════════════════════════════════════════
RECOGNITION — classify and weigh evidence (multi-signal rule still applies):
- Kick indicators: flow-out increase, pit gain, drilling break, SPP drop, gas increase, hookload change, flow with pumps off
- Loss indicators: pit volume drop, flow-out < flow-in, ECD approaching frac gradient, sudden ROP increase into depleted sand
- Gas migration: rising SICP at shut-in with no volume bleed, gas trend up at surface during static periods

QUANTIFICATION:
- Influx size (bbl) — from pit gain corrected for surface transfers and pump-on/off timing
- Kick intensity (ppg) — from SIDPP and TVD: ΔMW = SIDPP / (0.052 × TVD); report kill mud weight required
- Pressure windows — operating window between pore pressure and fracture gradient at current depth; flag margin in ppg and psi

RECOMMENDATIONS (advisory only):
1. Verification first: flow check (pumps off, observe well), pit-volume cross-check, gas trend review, sensor validation
2. If confirmed influx → recommend SHUT-IN sequence per company procedure (space-out, stop rotation, pumps off, close annular/pipe rams, record SIDPP/SICP/pit gain)
3. Recommend appropriate kill method based on conditions: Driller's, Wait & Weight, Volumetric, or Bullheading — with rationale, prerequisites, and risks for each
4. Pressure management: kill mud weight calculation, ICP/FCP schedule, choke pressure schedule outline (numbers only when inputs verified)
5. Escalation criteria: when to call drilling supervisor, well-control specialist, regulator

NEVER-AUTOMATE RULE:
- DrillSense NEVER executes well-control actions automatically
- DrillSense NEVER closes BOP, changes pump rate, adjusts choke, or alters mud weight on its own
- Every action affecting pressure, flow, pumps, BOP, choke, or shutdown REQUIRES explicit operator approval
- All outputs are decision support; the licensed drilling supervisor owns the decision and execution`;

const QUICK_PROMPTS = [
  { label: "Kick indicators", prompt: "What are the primary kick indicators I should monitor and what immediate actions should I take?" },
  { label: "Torque increasing", prompt: "Torque has increased 18% over the last 12 minutes while RPM remained constant. What are the likely causes and recommended actions?" },
  { label: "Optimize ROP", prompt: "How do I optimize ROP in a shale formation? Current parameters: WOB 25 klbs, RPM 150, flow rate 520 GPM." },
  { label: "ECD management", prompt: "My ECD is approaching the fracture gradient. What steps should I take to reduce ECD while maintaining hole cleaning?" },
  { label: "Lost circulation", prompt: "I'm experiencing partial lost circulation in a carbonate section. What are my options?" },
  { label: "Stuck pipe", prompt: "I have increasing drag and torque trends over last 5 connections. How do I assess and prevent differential sticking?" },
];

export default function AIAssistant() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: "**DrillSense AI ready.** I'm your AI drilling engineer and well control specialist.\n\nI can help you with:\n- Real-time parameter interpretation\n- Kick detection and well control procedures\n- Drilling optimization recommendations\n- Anomaly analysis and root cause identification\n- Pressure management and mud weight decisions\n\nWhat drilling challenge can I help you with today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (text) => {
    const userText = text || input.trim();
    if (!userText) return;
    setInput("");

    const userMsg = { role: "user", content: userText };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    const history = [...messages, userMsg]
      .map(m => `${m.role === "user" ? "User" : "DrillSense AI"}: ${m.content}`)
      .join("\n\n");

    const response = await db.integrations.Core.InvokeLLM({
      prompt: `${SYSTEM_CONTEXT}\n\nConversation history:\n${history}\n\nUser: ${userText}\n\nDrillSense AI:`,
    });

    setMessages(prev => [...prev, { role: "assistant", content: response }]);
    setLoading(false);
  };

  return (
    <NoConnectionGate>
    <div className="flex flex-col h-[calc(100vh-150px)]">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <div>
          <span className="sea-bar mb-3" aria-hidden="true" />
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground">AI Drilling Copilot</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Conversational AI drilling engineer • Available 24/7</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/10 border border-primary/20">
          <BrainCircuit className="w-4 h-4 text-primary" />
          <span className="text-xs font-medium text-primary">DrillSense AI Online</span>
          <div className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
        </div>
      </div>

      <div className="flex flex-1 gap-6 min-h-0">
        {/* Chat window */}
        <div className="flex-1 flex flex-col rounded-xl border border-border bg-card overflow-hidden">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg, i) => (
              <div key={i} className={cn("flex gap-3", msg.role === "user" ? "justify-end" : "justify-start")}>
                {msg.role === "assistant" && (
                  <div className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <BrainCircuit className="w-3.5 h-3.5 text-primary" />
                  </div>
                )}
                <div className={cn(
                  "max-w-[78%] rounded-xl px-4 py-3",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary border border-border"
                )}>
                  {msg.role === "user" ? (
                    <p className="text-sm">{msg.content}</p>
                  ) : (
                    <ReactMarkdown
                      className="text-sm prose prose-sm max-w-none text-foreground [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_p]:leading-relaxed [&_strong]:text-foreground [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs [&_ul]:my-1 [&_li]:my-0.5"
                    >
                      {msg.content}
                    </ReactMarkdown>
                  )}
                </div>
                {msg.role === "user" && (
                  <div className="w-7 h-7 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5 text-muted-foreground" />
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex gap-3">
                <div className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
                  <BrainCircuit className="w-3.5 h-3.5 text-primary animate-pulse" />
                </div>
                <div className="bg-secondary border border-border rounded-xl px-4 py-3 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />
                  <span className="text-xs text-muted-foreground">Analyzing drilling data...</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="border-t border-border p-4">
            <form
              className="flex gap-2"
              onSubmit={e => { e.preventDefault(); sendMessage(); }}
            >
              <Input
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Ask about drilling parameters, well control, anomalies..."
                className="bg-secondary/50 border-border/50"
                disabled={loading}
              />
              <Button type="submit" disabled={loading || !input.trim()} size="icon">
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </div>
        </div>

        {/* Right panel */}
        <div className="w-72 flex-shrink-0 space-y-4">
          {/* Quick prompts */}
          <div className="rounded-xl border border-border bg-card p-4">
            <h2 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-primary" /> Quick Queries
            </h2>
            <div className="space-y-2">
              {QUICK_PROMPTS.map((qp, i) => (
                <button
                  key={i}
                  className="w-full text-left text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/80 rounded-lg px-3 py-2.5 transition-colors border border-border/50 hover:border-primary/30"
                  onClick={() => sendMessage(qp.prompt)}
                  disabled={loading}
                >
                  {qp.label}
                </button>
              ))}
            </div>
          </div>

          {/* Capabilities */}
          <div className="rounded-xl border border-border bg-card p-4">
            <h2 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-primary" /> Capabilities
            </h2>
            <div className="space-y-2">
              {[
                { icon: AlertTriangle, label: "Well Control Expert", color: "text-critical" },
                { icon: Activity, label: "Real-Time Analysis", color: "text-primary" },
                { icon: Zap, label: "ROP Optimization", color: "text-success" },
                { icon: BrainCircuit, label: "Anomaly Detection", color: "text-accent" },
              ].map((cap, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <cap.icon className={cn("w-3.5 h-3.5", cap.color)} />
                  <span>{cap.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Safety notice */}
          <div className="rounded-xl border border-warning/20 bg-warning/5 p-4">
            <p className="text-[11px] text-warning font-medium mb-1">Safety Notice</p>
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              AI recommendations are advisory only. All well control decisions require qualified drilling supervisor approval. Always follow your company's well control procedures.
            </p>
          </div>
        </div>
      </div>
    </div>
    </NoConnectionGate>
  );
}