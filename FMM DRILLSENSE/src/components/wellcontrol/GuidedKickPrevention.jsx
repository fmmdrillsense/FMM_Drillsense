import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLiveData } from "@/lib/LiveDataContext";
import { ArrowRight, ArrowLeft, ShieldCheck, Send, Loader2, CheckCircle, AlertCircle, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const FORMATIONS = [
  { id: "sandstone",   label: "Sandstone (normal-pressure)", ppg: 8.6,  frac: 14.5 },
  { id: "shale_norm",  label: "Shale (normal-pressure)",     ppg: 9.0,  frac: 15.0 },
  { id: "shale_over",  label: "Shale (over-pressured)",      ppg: 12.5, frac: 15.5 },
  { id: "carbonate",   label: "Carbonate / Limestone",       ppg: 9.5,  frac: 16.5 },
  { id: "salt",        label: "Salt section",                ppg: 9.0,  frac: 19.0 },
  { id: "depleted",    label: "Depleted reservoir",          ppg: 6.5,  frac: 11.0 },
  { id: "hpht",        label: "HPHT zone",                   ppg: 15.0, frac: 17.5 },
];

const HOLE_SIZES = [
  { id: "26",   label: '26" surface',     flow: 900 },
  { id: "17.5", label: '17.5" intermediate', flow: 700 },
  { id: "12.25", label: '12.25" production', flow: 500 },
  { id: "8.5",  label: '8.5" reservoir',  flow: 350 },
  { id: "6",    label: '6" slimhole',     flow: 220 },
];

// Convert GPM ↔ L/min for OpenLab payload (1 GPM ≈ 3.7854 L/min)
const GPM_TO_LPM = 3.7854;

function recommend({ formation, hole, tvd, kickTolerance }) {
  // Trip margin + overbalance buffer (ppg) over pore pressure
  const overbalance = 0.5;
  const safetyOverbalance = formation.id === "hpht" ? 0.8 : overbalance;
  const targetMW = Math.min(formation.frac - 0.3, formation.ppg + safetyOverbalance);

  // Flow rate (GPM) baseline by hole size, scaled up slightly for over-pressured zones
  const baseFlow = hole.flow;
  const flowGPM = formation.id === "shale_over" || formation.id === "hpht" ? baseFlow * 1.05 : baseFlow;

  // ECD margin
  const ecdMax = formation.frac - 0.2;

  // RPM — typical surface RPM range
  const rpm = hole.id === "26" || hole.id === "17.5" ? 120 : 90;

  // ROP cap to avoid overloading annulus
  const ropMax = hole.id === "26" ? 25 : hole.id === "8.5" ? 12 : 18;

  // WOB target (kN) by hole size (rough)
  const wobKN = hole.id === "26" ? 80 : hole.id === "8.5" ? 35 : 60;

  // Kick tolerance (bbl) — used to set pit-gain alarm
  const pitAlarm = Math.max(2, Number(kickTolerance) || 3);

  return {
    mudWeight: +targetMW.toFixed(2),
    flowGPM: Math.round(flowGPM),
    flowLPM: Math.round(flowGPM * GPM_TO_LPM),
    ecdMax: +ecdMax.toFixed(2),
    rpm,
    ropMax,
    wobKN,
    pitAlarm,
    porePressure: formation.ppg,
    fracGradient: formation.frac,
    tvd,
    safetyOverbalance,
  };
}

export default function GuidedKickPrevention() {
  const { setSetpoints, activeSimulationId } = useLiveData();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    wellName: "",
    tvd: "3000",
    holeSize: "12.25",
    formationId: "shale_norm",
    kickTolerance: "3",
    currentMW: "10.0",
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const formation = FORMATIONS.find((f) => f.id === form.formationId);
  const hole = HOLE_SIZES.find((h) => h.id === form.holeSize);
  const rec = useMemo(
    () => recommend({ formation, hole, tvd: Number(form.tvd), kickTolerance: form.kickTolerance }),
    [formation, hole, form.tvd, form.kickTolerance]
  );

  const currentMW = Number(form.currentMW);
  const underbalanced = currentMW < formation.ppg;
  const overFrac = currentMW > formation.frac;

  const upd = (k) => (v) => setForm((s) => ({ ...s, [k]: typeof v === "object" ? v.target.value : v }));

  const apply = async () => {
    setBusy(true);
    setResult(null);
    // Keys match the control panel (field units). Mud weight has no OpenLab setpoint, so it stays a recommendation to apply at the mud pits.
    const payload = {
      MainPumpFlowRate: rec.flowLPM,
      SurfaceRPM: rec.rpm,
      ROPSetpoint: rec.ropMax,
      WOBSetpoint: rec.wobKN,
    };
    try {
      setResult(await setSetpoints(payload));
    } catch (e) {
      setResult({ ok: false, message: e.message || "Could not send the setpoints." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
        <div className="w-9 h-9 rounded-lg bg-primary/15 flex items-center justify-center">
          <ShieldCheck className="w-4 h-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">Guided Kick-Prevention Session</h2>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Enter well & formation info → get safe parameter recommendations → push them to your simulation.
          </p>
        </div>
        <Badge variant="outline" className="text-[10px]">Step {step}/3</Badge>
      </div>

      <div className="p-5 space-y-5">
        {step === 1 && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">Tell us about the well.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">Well name</Label>
                <Input value={form.wellName} onChange={upd("wellName")} placeholder="e.g. Well-A12" />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">True Vertical Depth (m)</Label>
                <Input type="number" value={form.tvd} onChange={upd("tvd")} />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">Hole / casing size</Label>
                <Select value={form.holeSize} onValueChange={upd("holeSize")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {HOLE_SIZES.map((h) => <SelectItem key={h.id} value={h.id}>{h.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">Current mud weight (ppg)</Label>
                <Input type="number" step="0.1" value={form.currentMW} onChange={upd("currentMW")} />
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => setStep(2)} className="gap-2">Next <ArrowRight className="w-4 h-4" /></Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">Pick the formation you are drilling and your kick tolerance.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">Formation type</Label>
                <Select value={form.formationId} onValueChange={upd("formationId")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FORMATIONS.map((f) => <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">Kick tolerance (bbl)</Label>
                <Input type="number" value={form.kickTolerance} onChange={upd("kickTolerance")} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-border bg-secondary/20 p-2">
                <p className="text-[10px] text-muted-foreground uppercase">Pore P</p>
                <p className="text-base font-mono font-bold">{formation.ppg} <span className="text-[10px] text-muted-foreground">ppg</span></p>
              </div>
              <div className="rounded-lg border border-border bg-secondary/20 p-2">
                <p className="text-[10px] text-muted-foreground uppercase">Frac Grad</p>
                <p className="text-base font-mono font-bold">{formation.frac} <span className="text-[10px] text-muted-foreground">ppg</span></p>
              </div>
              <div className="rounded-lg border border-border bg-secondary/20 p-2">
                <p className="text-[10px] text-muted-foreground uppercase">Window</p>
                <p className="text-base font-mono font-bold">{(formation.frac - formation.ppg).toFixed(1)} <span className="text-[10px] text-muted-foreground">ppg</span></p>
              </div>
            </div>

            {(underbalanced || overFrac) && (
              <div className={cn(
                "rounded-lg border p-3 text-xs flex gap-2",
                underbalanced ? "border-critical/40 bg-critical/10 text-critical" : "border-warning/40 bg-warning/10 text-warning"
              )}>
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>
                  {underbalanced
                    ? `Current MW (${currentMW} ppg) is BELOW pore pressure (${formation.ppg} ppg) — kick risk is very high. Raise MW immediately.`
                    : `Current MW (${currentMW} ppg) exceeds fracture gradient (${formation.frac} ppg) — risk of lost circulation. Reduce MW.`}
                </span>
              </div>
            )}

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)} className="gap-2"><ArrowLeft className="w-4 h-4" /> Back</Button>
              <Button onClick={() => setStep(3)} className="gap-2">See Recommendations <ArrowRight className="w-4 h-4" /></Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              <p className="text-sm font-semibold">Recommended setpoints to prevent kick</p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { label: "Mud Weight",    val: rec.mudWeight, unit: "ppg" },
                { label: "Flow Rate",     val: `${rec.flowGPM} GPM`, unit: `${rec.flowLPM} L/min` },
                { label: "Max ECD",       val: rec.ecdMax, unit: "ppg" },
                { label: "Surface RPM",   val: rec.rpm,    unit: "rpm" },
                { label: "Max ROP",       val: rec.ropMax, unit: "m/h" },
                { label: "Target WOB",    val: rec.wobKN,  unit: "kN" },
                { label: "Pit-Gain Alarm",val: rec.pitAlarm, unit: "bbl" },
                { label: "Overbalance",   val: rec.safetyOverbalance, unit: "ppg over PP" },
              ].map((c, i) => (
                <div key={i} className="rounded-lg border border-primary/20 bg-primary/5 p-3">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{c.label}</p>
                  <p className="text-lg font-bold font-mono text-foreground mt-0.5">{c.val}</p>
                  <p className="text-[10px] text-muted-foreground">{c.unit}</p>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-border bg-secondary/20 p-3 text-xs text-muted-foreground leading-relaxed">
              <strong className="text-foreground">Rationale:</strong> Keeps hydrostatic pressure {rec.safetyOverbalance} ppg above pore pressure
              ({rec.porePressure} ppg) while staying below the fracture gradient ({rec.fracGradient} ppg). Flow rate matched to {hole.label}.
              Pit-gain alarm at {rec.pitAlarm} bbl flags an influx before it can develop into a full kick.
            </div>

            {!activeSimulationId && (
              <div className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs text-warning">
                Connect to a running OpenLab simulation in the Live Monitor to push these setpoints automatically.
              </div>
            )}

            <div className="flex justify-between flex-wrap gap-2">
              <Button variant="outline" onClick={() => setStep(2)} className="gap-2"><ArrowLeft className="w-4 h-4" /> Back</Button>
              <Button onClick={apply} disabled={busy || !activeSimulationId} className="gap-2">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Apply to Simulation
              </Button>
            </div>

            {result && (
              <div className={cn(
                "rounded-lg border p-3 flex items-start gap-2 text-xs",
                result.ok ? "border-success/30 bg-success/5 text-success" : "border-critical/30 bg-critical/5 text-critical"
              )}>
                {result.ok ? <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />}
                <span>{result.message || (result.ok ? "Setpoints pushed to OpenLab." : "Failed to push setpoints.")}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
