import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Accordion, AccordionItem, AccordionTrigger, AccordionContent,
} from "@/components/ui/accordion";
import {
  Loader2, Send, Pause, Square, RefreshCw, Sliders, CheckCircle, AlertCircle,
} from "lucide-react";
import { useLiveData } from "@/lib/LiveDataContext";
import { cn } from "@/lib/utils";

/**
 * Remote Drilling Control — pushes the full set of OpenLab controlling factors
 * (pumps, rotary, hoisting, auto driller, BOP, choke, mud pits, auto-connection)
 * to the active simulation. All values are entered in operator units and converted
 * to OpenLab SI by LiveDataContext.setSetpoints.
 */

// Each numeric field has: key, label, unit, step, defaultVal (optional), hint
const NUMERIC_FIELDS = {
  MainPumpFlowRate:    { label: "Main pump rate",        unit: "L/min", step: 50 },
  SurfaceRPM:          { label: "Surface RPM",           unit: "rpm",   step: 5 },
  TopOfStringVelocity: { label: "Top of string speed",   unit: "m/s",   step: 0.05 },
  ROPSetpoint:         { label: "ROP setpoint",          unit: "m/h",   step: 1 },
  WOBSetpoint:         { label: "WOB setpoint",          unit: "kN",    step: 1 },
  LiftPumpFlowRate:    { label: "Lift pump rate",        unit: "L/min", step: 25 },
  ChokeOpening:        { label: "Mud return choke opening", unit: "%",  step: 1 },
  LowerTripHeight:     { label: "Lower trip height",     unit: "m",     step: 0.1 },
  UpperTripHeight:     { label: "Upper trip height",     unit: "m",     step: 0.1 },
};

const SELECT_OPTIONS = {
  AutoDrillerMode:      ["ROP", "WOB"],
  BOPMode:              ["Open", "Water riser"],
  LiftPumpControlMode:  ["Bypass", "Flow rate", "Lift delta pressure", "Lift pressure", "Bottom hole pressure", "PWD pressure", "Bottom hole ECD", "PWD ECD"],
  ChokeControlMode:     ["Manual", "Choke delta pressure", "Stand pipe pressure", "PWD pressure", "PWD ECD"],
  ActivePit:            ["Main", "Return pit"],
};

export default function SetpointsPanel() {
  const {
    connection, simulations, activeSimulationId,
    selectSimulation, refreshSimulations, setSetpoints, liveData,
  } = useLiveData();

  const [values, setValues] = useState({
    // numerics
    MainPumpFlowRate: "", SurfaceRPM: "", TopOfStringVelocity: "",
    ROPSetpoint: "", WOBSetpoint: "",
    LiftPumpFlowRate: "", ChokeOpening: "",
    LowerTripHeight: "", UpperTripHeight: "",
    // selects
    AutoDrillerMode: "ROP",
    BOPMode: "Open",
    LiftPumpControlMode: "Bypass",
    ChokeControlMode: "Manual",
    ActivePit: "Main",
    // booleans
    ControlMainPit: false,
    ContinuousCirculation: false,
    UseAutoConnection: false,
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  // Seed from live values where possible
  useEffect(() => {
    if (!liveData) return;
    setValues((prev) => ({
      ...prev,
      MainPumpFlowRate:    prev.MainPumpFlowRate    || (liveData.flowIn != null ? Math.round(liveData.flowIn) : ""),
      SurfaceRPM:          prev.SurfaceRPM          || (liveData.rpm != null ? Math.round(liveData.rpm) : ""),
      TopOfStringVelocity: prev.TopOfStringVelocity || (liveData.topOfStringVelocity ?? ""),
      ChokeOpening:        prev.ChokeOpening        || (liveData.chokeOpening != null ? Math.round(liveData.chokeOpening * 100) : ""),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveData?.time]);

  if (connection?.sourceId !== "openlab") return null;

  const upd = (k, v) => setValues((s) => ({ ...s, [k]: v }));

  const submit = async (opts = {}) => {
    setBusy(true);
    setResult(null);
    try {
      const out = { ...values };
      // strip empty numeric strings
      for (const k of Object.keys(NUMERIC_FIELDS)) {
        if (out[k] === "" || out[k] == null) delete out[k];
        else out[k] = Number(out[k]);
      }
      const res = await setSetpoints(out, opts);
      setResult(res);
    } catch (err) {
      setResult({ ok: false, message: err?.message || "Failed to push setpoints to OpenLab." });
    } finally {
      setBusy(false);
    }
  };

  const num = (key) => {
    const f = NUMERIC_FIELDS[key];
    return (
      <div key={key} className="space-y-1">
        <Label className="text-[10px] sm:text-[11px] text-muted-foreground">
          {f.label} <span className="text-muted-foreground/60">({f.unit})</span>
        </Label>
        <Input
          type="number" step={f.step} inputMode="decimal"
          value={values[key] ?? ""}
          onChange={(e) => upd(key, e.target.value)}
          className="h-8 sm:h-9 text-xs sm:text-sm font-mono"
        />
      </div>
    );
  };

  const sel = (key, label) => (
    <div key={key} className="space-y-1">
      <Label className="text-[10px] sm:text-[11px] text-muted-foreground">{label}</Label>
      <Select value={values[key]} onValueChange={(v) => upd(key, v)}>
        <SelectTrigger className="h-8 sm:h-9 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          {SELECT_OPTIONS[key].map((o) => (
            <SelectItem key={o} value={o} className="text-xs">{o}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const bool = (key, label) => (
    <div key={key} className="flex items-center justify-between gap-3 py-1.5">
      <Label className="text-[11px] sm:text-xs text-foreground">{label}</Label>
      <Switch checked={!!values[key]} onCheckedChange={(v) => upd(key, v)} />
    </div>
  );

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-5 py-3 sm:py-4 border-b border-border">
        <Sliders className="w-4 h-4 text-primary flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <h2 className="text-xs sm:text-sm font-bold text-foreground uppercase tracking-wider">Remote Drilling Control</h2>
          <p className="text-[10px] sm:text-[11px] text-muted-foreground mt-0.5">
            Push setpoints to the active OpenLab simulation. Applied at next time step.
          </p>
        </div>
        <Badge variant="outline" className="text-[9px] sm:text-[10px] border-primary/30 text-primary hidden sm:inline-flex">
          LIVE CONTROL
        </Badge>
      </div>

      <div className="p-3 sm:p-5 space-y-4">
        {/* Simulation picker */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-[11px] sm:text-xs text-muted-foreground">Active Simulation</Label>
            <Button size="sm" variant="ghost" className="h-6 text-[10px] sm:text-[11px] gap-1"
              onClick={() => refreshSimulations()}>
              <RefreshCw className="w-3 h-3" /> Refresh
            </Button>
          </div>
          <Select value={activeSimulationId || ""} onValueChange={selectSimulation}>
            <SelectTrigger className="h-8 sm:h-9 text-xs">
              <SelectValue placeholder={simulations.length ? "Choose simulation…" : "No simulations found"} />
            </SelectTrigger>
            <SelectContent>
              {simulations.map((s) => (
                <SelectItem key={s.id} value={s.id} className="text-xs">
                  <span className="font-mono">{s.name || s.configurationName || s.id.slice(0, 8)}</span>
                  <span className="ml-2 text-muted-foreground">[{s.status}]</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Accordion type="multiple" defaultValue={["pumps", "auto"]} className="space-y-1">
          {/* Pumps & rotary */}
          <AccordionItem value="pumps" className="border border-border rounded-lg px-3">
            <AccordionTrigger className="text-xs sm:text-sm py-2.5 hover:no-underline">
              Pumps, Rotary & Hoisting
            </AccordionTrigger>
            <AccordionContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-2">
                {num("MainPumpFlowRate")}
                {num("SurfaceRPM")}
                {num("TopOfStringVelocity")}
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Auto driller */}
          <AccordionItem value="auto" className="border border-border rounded-lg px-3">
            <AccordionTrigger className="text-xs sm:text-sm py-2.5 hover:no-underline">
              Auto Driller
            </AccordionTrigger>
            <AccordionContent>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pb-2">
                {sel("AutoDrillerMode", "Mode")}
                {num("ROPSetpoint")}
                {num("WOBSetpoint")}
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* BOP */}
          <AccordionItem value="bop" className="border border-border rounded-lg px-3">
            <AccordionTrigger className="text-xs sm:text-sm py-2.5 hover:no-underline">BOP</AccordionTrigger>
            <AccordionContent>
              <div className="pb-2">{sel("BOPMode", "BOP state")}</div>
            </AccordionContent>
          </AccordionItem>

          {/* Lift pump */}
          <AccordionItem value="lift" className="border border-border rounded-lg px-3">
            <AccordionTrigger className="text-xs sm:text-sm py-2.5 hover:no-underline">
              Lift Pump Control
            </AccordionTrigger>
            <AccordionContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-2">
                {sel("LiftPumpControlMode", "Control mode")}
                {num("LiftPumpFlowRate")}
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Choke */}
          <AccordionItem value="choke" className="border border-border rounded-lg px-3">
            <AccordionTrigger className="text-xs sm:text-sm py-2.5 hover:no-underline">
              Mud Return Choke
            </AccordionTrigger>
            <AccordionContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-2">
                {sel("ChokeControlMode", "Control mode")}
                {num("ChokeOpening")}
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Mud pits */}
          <AccordionItem value="pits" className="border border-border rounded-lg px-3">
            <AccordionTrigger className="text-xs sm:text-sm py-2.5 hover:no-underline">
              Mud Pits
            </AccordionTrigger>
            <AccordionContent>
              <div className="pb-2 space-y-1">
                {sel("ActivePit", "Active pit")}
                {bool("ControlMainPit", "Control main pit")}
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Auto connection */}
          <AccordionItem value="conn" className="border border-border rounded-lg px-3">
            <AccordionTrigger className="text-xs sm:text-sm py-2.5 hover:no-underline">
              Auto Connection
            </AccordionTrigger>
            <AccordionContent>
              <div className="pb-2 space-y-1">
                {bool("ContinuousCirculation", "Continuous circulation")}
                {bool("UseAutoConnection", "Use auto connection")}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  {num("LowerTripHeight")}
                  {num("UpperTripHeight")}
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => submit()} disabled={busy || !activeSimulationId} className="gap-2 h-9 text-xs sm:text-sm flex-1 sm:flex-none">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Apply Setpoints
          </Button>
          <Button variant="outline" onClick={() => submit({ shouldPause: true })} disabled={busy || !activeSimulationId} className="gap-2 h-9 text-xs sm:text-sm">
            <Pause className="w-4 h-4" /> Pause
          </Button>
          <Button variant="outline" className="gap-2 h-9 text-xs sm:text-sm text-critical border-critical/30 hover:bg-critical/10"
            onClick={() => submit({ shouldComplete: true })} disabled={busy || !activeSimulationId}>
            <Square className="w-4 h-4" /> Complete
          </Button>
        </div>

        {result && (
          <div className={cn(
            "rounded-lg border p-3 flex items-start gap-2 text-[11px] sm:text-xs",
            result.ok ? "border-success/30 bg-success/5 text-success" : "border-critical/30 bg-critical/5 text-critical"
          )}>
            {result.ok ? <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />}
            <span className="break-words">{result.message || (result.ok ? "Setpoints accepted." : "Failed to push setpoints.")}</span>
          </div>
        )}
      </div>
    </div>
  );
}
