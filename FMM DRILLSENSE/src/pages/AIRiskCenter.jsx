import { useMemo, useState } from "react";
import db from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BrainCircuit, AlertTriangle, RefreshCw, WifiOff, Link2, Activity } from "lucide-react";
import { useLiveData } from "@/lib/LiveDataContext";
import { Link } from "react-router-dom";
import { engineeringUnits as U } from "@/utils/engineeringUnits";

const finite = (value) => (value == null || !Number.isFinite(Number(value)) ? null : Number(value));
const fmt = (value, places = 1) => value == null ? "—" : Number(value).toFixed(places);

function latestWindow(dataHistory, seconds = 30) {
  const usable = (dataHistory || []).filter((row) => Number.isFinite(row?._t));
  if (usable.length < 3) return [];
  const latest = usable[usable.length - 1]._t;
  return usable.filter((row) => latest - row._t <= seconds * 1000);
}

function getSignalChecks(liveData, history) {
  const window = latestWindow(history);
  if (window.length < 3 || liveData?.stale || liveData?.sourceQuality?.stale || liveData?.sourceQuality?.repeated || liveData?.sourceQuality?.clockProblem) return { ready: false, checks: [] };
  const start = window[0];
  const end = window[window.length - 1];
  const spanSeconds = Math.max(0, Math.round((end._t - start._t) / 1000));
  if (spanSeconds < 30) return { ready: false, checks: [], spanSeconds };
  const recentThree = window.slice(-3);
  const flowValues = recentThree.map((row) => finite(row.flowDelta) == null ? null : U.lpmToGpm(row.flowDelta));
  const flowGpm = flowValues[flowValues.length - 1];
  const sustainedFlow = flowValues.every((value) => value != null && value > 8);
  const pitGainBbl = finite(start.pitVol) != null && finite(end.pitVol) != null ? U.m3ToBbl(end.pitVol - start.pitVol) : null;
  const sppDropPsi = finite(start.spp) != null && finite(end.spp) != null ? U.barToPsi(start.spp - end.spp) : null;
  return {
    ready: true,
    spanSeconds,
    checks: [
      { label: "Positive flow imbalance", value: flowGpm, unit: "GPM", threshold: 8, triggered: sustainedFlow, detail: "Flow out minus flow in must exceed the threshold for three consecutive samples." },
      { label: "Pit volume gain", value: pitGainBbl, unit: "bbl", threshold: 3, triggered: pitGainBbl != null && pitGainBbl > 3, detail: "Change across the full 30-second-or-longer data window." },
      { label: "Standpipe pressure drop", value: sppDropPsi, unit: "psi", threshold: 150, triggered: sppDropPsi != null && sppDropPsi > 150, detail: "Drop across the full 30-second-or-longer data window." },
    ],
  };
}

export default function AIRiskCenter() {
  const { isConnected, isLive, liveData, connection, dataHistory } = useLiveData();
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState("");
  const [analysisError, setAnalysisError] = useState("");
  const supportsKnownUnits = connection?.sourceId === "openlab" || liveData?.source === "openlab_api";
  const signalSummary = useMemo(() => getSignalChecks(liveData, dataHistory), [liveData, dataHistory]);

  if (!isConnected || !isLive || !liveData) {
    return <div className="flex min-h-[60vh] flex-col items-center justify-center space-y-6"><div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary"><WifiOff className="h-9 w-9 text-muted-foreground" /></div><div className="space-y-2 text-center"><h2 className="text-xl font-bold text-foreground">No Live Data Connected</h2><p className="max-w-sm text-sm text-muted-foreground">Live readings are required before this page can show indicator checks. No thresholds means no inference.</p></div><Link to="/monitor"><Button className="gap-2"><Link2 className="h-4 w-4" />{isConnected ? "Go to Live Monitor" : "Connect Data Source"}</Button></Link></div>;
  }

  if (!supportsKnownUnits) {
    return <div className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center gap-4 text-center"><AlertTriangle className="h-10 w-10 text-warning" /><h1 className="text-xl font-bold">Unit mapping not verified</h1><p className="text-sm text-muted-foreground">This connector does not currently declare a validated unit contract for risk checks. The readings are available in Live Monitor, but this page will not score them or label them as risk probabilities.</p><Link to="/monitor"><Button variant="outline">Review source data</Button></Link></div>;
  }

  const readings = [
    ["Flow in", liveData.flowIn, "L/min"], ["Flow out", liveData.flowOut, "L/min"], ["SPP", liveData.spp, "bar"],
    ["ECD", liveData.ecd, "SG"], ["Gas flow out", liveData.gas, "L/min"], ["Pit volume", liveData.pitVol, "m³"],
    ["Torque", liveData.torque, "kN·m"], ["WOB", liveData.wob, "kN"], ["ROP", liveData.rop, "m/h"],
  ];

  const handleAIAnalysis = async () => {
    setAnalysisLoading(true);
    setAnalysisError("");
    try {
      const prompt = `Summarize these verified live OpenLab readings and their timestamps only. Do not call any condition a kick, loss, or failure; do not give operational instructions or claim a probability. Distinguish observed values from interpretation and clearly state missing rig state, pump status, and formation limits. Signal checks are screening indicators only, not validated diagnoses. Data window: ${signalSummary.spanSeconds ?? 0} seconds. Readings (OpenLab normalized units): ${readings.map(([name, value, unit]) => `${name}: ${value ?? "missing"} ${unit}`).join("; ")}. Screening checks: ${signalSummary.checks.map((c) => `${c.label}: ${fmt(c.value)} ${c.unit}, threshold ${c.threshold}, ${c.triggered ? "crossed" : "not crossed"}`).join("; ")}.`;
      const result = await db.integrations.Core.InvokeLLM({ prompt });
      if (typeof result !== "string" || !result.trim()) throw new Error("AI service returned no summary.");
      setAiAnalysis(result);
    } catch (error) {
      setAnalysisError(error?.message || "AI summary is unavailable. Review the readings directly.");
    } finally {
      setAnalysisLoading(false);
    }
  };

  return <div className="space-y-6">
    <div><span className="sea-bar mb-3" aria-hidden="true" /><h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground">AI Risk Center</h1><p className="mt-0.5 text-sm text-muted-foreground">Live data from <span className="font-medium text-primary">{connection?.sourceName || "OpenLab"}</span></p></div>
    <div role="note" className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" /><p>These are unit-aware screening checks, not validated probabilities or a kick detector. A crossed threshold is not a diagnosis; no crossed threshold does not establish that the well is safe. Follow the approved rig procedures and supervisor direction.</p></div>
    <section className="rounded-xl border border-border bg-card p-5"><div className="mb-4 flex items-center gap-2"><Activity className="h-4 w-4 text-primary" /><h2 className="font-semibold">Screening indicators</h2><Badge variant="outline" className="ml-auto">30-second window</Badge></div>
      {!signalSummary.ready ? <p className="text-sm text-muted-foreground">Waiting for at least three fresh samples spanning 30 seconds. No screening conclusion is available yet.</p> : <div className="grid gap-3 md:grid-cols-3">{signalSummary.checks.map((check) => <div key={check.label} className={`rounded-lg border p-4 ${check.triggered ? "border-warning/40 bg-warning/5" : "border-border bg-secondary/20"}`}><p className="text-sm font-semibold">{check.label}</p><p className="mt-2 font-mono text-xl">{fmt(check.value)} <span className="text-xs text-muted-foreground">{check.unit}</span></p><p className="mt-1 text-xs text-muted-foreground">Threshold: &gt; {check.threshold} {check.unit}. {check.detail}</p><Badge variant="outline" className="mt-3">{check.triggered ? "Threshold crossed" : check.value == null ? "Reading unavailable" : "No listed threshold crossed"}</Badge></div>)}</div>}
    </section>
    <section className="rounded-xl border border-border bg-card p-5"><h2 className="mb-4 font-semibold">Live readings</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{readings.map(([label, value, unit]) => <div key={label} className="rounded-lg border border-border bg-secondary/20 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-mono text-lg">{fmt(value, 2)} <span className="text-xs text-muted-foreground">{unit}</span></p></div>)}</div><p className="mt-4 text-xs text-muted-foreground">Data timestamp: {liveData.observedAt || liveData.time || "not supplied"}. Sample quality: {liveData.sourceQuality?.stale || liveData.stale ? "stale" : liveData.sourceQuality?.repeated ? "repeated" : "not flagged stale/repeated"}.</p></section>
    <section className="rounded-xl border border-border bg-card p-5"><div className="mb-3 flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-semibold"><BrainCircuit className="h-4 w-4 text-primary" />AI reading summary</h2><Button size="sm" variant="outline" onClick={handleAIAnalysis} disabled={analysisLoading || !signalSummary.ready}>{analysisLoading && <RefreshCw className="mr-2 h-3 w-3 animate-spin" />}{analysisLoading ? "Summarizing..." : "Summarize readings"}</Button></div>{analysisError && <p role="alert" className="mb-2 text-sm text-destructive">{analysisError}</p>}{aiAnalysis ? <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{aiAnalysis}</p> : <p className="text-sm text-muted-foreground">AI will summarize the observed readings only. It will not diagnose a kick or recommend control actions.</p>}</section>
  </div>;
}
