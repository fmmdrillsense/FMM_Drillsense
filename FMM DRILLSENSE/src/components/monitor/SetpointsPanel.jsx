import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { Loader2, Send, Pause, Square, RefreshCw, Sliders, CheckCircle, AlertCircle } from "lucide-react";
import { useLiveData } from "@/lib/LiveDataContext";
import { LIFT_PUMP_MODES, CHOKE_MODES } from "@/lib/openlabSetpoints";
import { cn } from "@/lib/utils";

const NUMERIC_FIELDS = {
  MainPumpFlowRate: { label: "Main pump rate", unit: "L/min", step: 50 },
  SurfaceRPM: { label: "Surface RPM", unit: "rpm", step: 5 },
  TopOfStringVelocity: { label: "Top of string speed", unit: "m/s", step: 0.05 },
  ROPSetpoint: { label: "ROP setpoint", unit: "m/h", step: 1 },
  WOBSetpoint: { label: "WOB setpoint", unit: "kN", step: 1 },
  LiftPumpFlowRate: { label: "Lift pump rate", unit: "L/min", step: 25 },
  ChokeOpening: { label: "Mud return choke opening", unit: "%", step: 1 },
  LowerTripHeight: { label: "Lower trip height", unit: "m", step: 0.1 },
  UpperTripHeight: { label: "Upper trip height", unit: "m", step: 0.1 },
};
const SELECT_OPTIONS = {
  AutoDrillerMode: ["ROP", "WOB"],
  BOPMode: ["Open", "Water riser"],
  LiftPumpControlMode: LIFT_PUMP_MODES,
  ChokeControlMode: CHOKE_MODES,
  ActivePit: ["Main", "Return pit"],
};
const INITIAL = {
  MainPumpFlowRate: "", SurfaceRPM: "", TopOfStringVelocity: "", ROPSetpoint: "", WOBSetpoint: "", LiftPumpFlowRate: "", ChokeOpening: "", LowerTripHeight: "", UpperTripHeight: "",
  AutoDrillerMode: "ROP", BOPMode: "Open", LiftPumpControlMode: "Bypass", ChokeControlMode: "Manual", ActivePit: "Main",
  ControlMainPit: false, ContinuousCirculation: false, UseAutoConnection: false,
};

export default function SetpointsPanel() {
  const { connection, simulations, activeSimulationId, selectSimulation, refreshSimulations, setSetpoints, liveData } = useLiveData();
  const [values, setValues] = useState(INITIAL);
  // Only fields the engineer actually changed are sent, so applying one change never resets the other controls to their defaults.
  const [changed, setChanged] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  // Show the simulation's current values as a starting point (these are not sent unless edited).
  useEffect(() => {
    if (!liveData) return;
    setValues((p) => ({
      ...p,
      MainPumpFlowRate: p.MainPumpFlowRate || Math.round(liveData.flowIn ?? 0),
      SurfaceRPM: p.SurfaceRPM || Math.round(liveData.rpm ?? 0),
      TopOfStringVelocity: p.TopOfStringVelocity || liveData.topOfStringVelocity || "",
      ChokeOpening: p.ChokeOpening || Math.round((liveData.chokeOpening ?? 0) * 100),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveData?.time]);

  if (connection?.sourceId !== "openlab") return null;

  const upd = (key, value) => {
    setValues((s) => ({ ...s, [key]: value }));
    setChanged((s) => new Set(s).add(key));
    setResult(null);
  };

  const submit = async (opts = {}) => {
    setBusy(true);
    setResult(null);
    try {
      const out = {};
      for (const key of changed) out[key] = values[key];
      const response = await setSetpoints(out, opts);
      setResult(response);
      if (response?.ok) setChanged(new Set());
    } catch (e) {
      setResult({ ok: false, message: e.message || "The OpenLab control request failed." });
    } finally {
      setBusy(false);
    }
  };

  const num = (k) => {
    const f = NUMERIC_FIELDS[k];
    return (
      <div key={k} className="space-y-1">
        <Label className="text-[10px] text-muted-foreground">{f.label} ({f.unit}){changed.has(k) && <span className="ml-1 text-primary">edited</span>}</Label>
        <Input type="number" step={f.step} value={values[k] ?? ""} onChange={(e) => upd(k, e.target.value)} className="h-8 text-xs font-mono" />
      </div>
    );
  };
  const sel = (k, label) => (
    <div key={k} className="space-y-1">
      <Label className="text-[10px] text-muted-foreground">{label}{changed.has(k) && <span className="ml-1 text-primary">edited</span>}</Label>
      <Select value={values[k]} onValueChange={(v) => upd(k, v)}>
        <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>{SELECT_OPTIONS[k].map((o) => <SelectItem key={o} value={o} className="text-xs">{o}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
  const bool = (k, label) => (
    <div key={k} className="flex items-center justify-between py-1.5">
      <Label className="text-xs">{label}</Label>
      <Switch checked={!!values[k]} onCheckedChange={(v) => upd(k, v)} />
    </div>
  );

  const pending = changed.size;
  const good = result?.ok;

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
        <Sliders className="w-4 h-4 text-primary" />
        <div className="flex-1">
          <h2 className="text-sm font-bold uppercase tracking-wider">OpenLab Simulation Control</h2>
          <p className="text-[11px] text-muted-foreground">Only the values you edit are sent. Changes are scheduled a few simulation steps ahead and read back from OpenLab. Never use this for live-rig control.</p>
        </div>
        <Badge variant="outline" className="text-[10px] border-warning/30 text-warning">SIMULATION ONLY</Badge>
      </div>
      <div className="p-4 space-y-4">
        <div>
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Active simulation</Label>
            <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={() => refreshSimulations()}><RefreshCw className="w-3 h-3" />Refresh</Button>
          </div>
          <Select value={activeSimulationId || ""} onValueChange={selectSimulation}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder={simulations.length ? "Choose simulation" : "No simulations found"} /></SelectTrigger>
            <SelectContent>{simulations.map((s) => <SelectItem key={s.id} value={s.id} className="text-xs">{s.name || s.configurationName || s.id.slice(0, 8)} [{s.status}]</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <Accordion type="multiple" defaultValue={["pumps", "auto"]}>
          <AccordionItem value="pumps"><AccordionTrigger className="text-xs">Pumps & rotary</AccordionTrigger><AccordionContent><div className="grid grid-cols-2 gap-2">{num("MainPumpFlowRate")}{num("SurfaceRPM")}{num("TopOfStringVelocity")}</div></AccordionContent></AccordionItem>
          <AccordionItem value="auto"><AccordionTrigger className="text-xs">Auto driller</AccordionTrigger><AccordionContent><div className="grid grid-cols-3 gap-2">{sel("AutoDrillerMode", "Mode")}{num("ROPSetpoint")}{num("WOBSetpoint")}</div></AccordionContent></AccordionItem>
          <AccordionItem value="bop"><AccordionTrigger className="text-xs">BOP</AccordionTrigger><AccordionContent>{sel("BOPMode", "BOP state")}</AccordionContent></AccordionItem>
          <AccordionItem value="lift"><AccordionTrigger className="text-xs">Lift pump</AccordionTrigger><AccordionContent><div className="grid grid-cols-2 gap-2">{sel("LiftPumpControlMode", "Mode")}{num("LiftPumpFlowRate")}</div></AccordionContent></AccordionItem>
          <AccordionItem value="choke"><AccordionTrigger className="text-xs">Choke</AccordionTrigger><AccordionContent><div className="grid grid-cols-2 gap-2">{sel("ChokeControlMode", "Mode")}{num("ChokeOpening")}</div></AccordionContent></AccordionItem>
          <AccordionItem value="pits"><AccordionTrigger className="text-xs">Mud pits</AccordionTrigger><AccordionContent>{sel("ActivePit", "Active pit")}{bool("ControlMainPit", "Control main pit")}</AccordionContent></AccordionItem>
          <AccordionItem value="conn"><AccordionTrigger className="text-xs">Auto connection</AccordionTrigger><AccordionContent>{bool("ContinuousCirculation", "Continuous circulation")}{bool("UseAutoConnection", "Use auto connection")}{num("LowerTripHeight")}{num("UpperTripHeight")}</AccordionContent></AccordionItem>
        </Accordion>
        <div className="flex gap-2">
          <Button onClick={() => submit()} disabled={busy || !activeSimulationId || pending === 0} className="gap-2 flex-1">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {pending ? `Apply ${pending} change${pending === 1 ? "" : "s"}` : "Apply"}
          </Button>
          <Button variant="outline" onClick={() => submit({ shouldPause: true })} disabled={busy || !activeSimulationId}><Pause className="w-4 h-4" />Pause</Button>
          <Button variant="outline" className="text-critical" onClick={() => submit({ shouldComplete: true })} disabled={busy || !activeSimulationId}><Square className="w-4 h-4" />Complete</Button>
        </div>
        {result && (
          <div role="status" className={cn("rounded-lg border p-3 flex gap-2 text-xs", good ? "border-success/30 bg-success/5 text-success" : "border-critical/30 bg-critical/5 text-critical")}>
            {good ? <CheckCircle className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
            <span>{result.message || (good ? "OpenLab accepted the change." : "OpenLab did not accept the change.")}</span>
          </div>
        )}
      </div>
    </div>
  );
}
