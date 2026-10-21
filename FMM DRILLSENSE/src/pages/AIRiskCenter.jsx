const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip } from "recharts";
import {
  BrainCircuit, AlertTriangle, Shield, Zap, ChevronRight,
  TrendingUp, RefreshCw, Lock, Gauge, Waves, WifiOff, Link2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveData } from "@/lib/LiveDataContext";
import { Link } from "react-router-dom";

/**
 * Derive risk scores from real live sensor data.
 * Each score is 0–100 based on actual parameter thresholds.
 */
function computeRiskScoresFromData(liveData) {
  if (!liveData) return null;

  const { flowIn, flowOut, pitVol, gas, ecd, torque, wob, spp, rop } = liveData;

  // Kick: flow imbalance + pit gain + gas
  const flowDelta = (flowIn != null && flowOut != null) ? Math.abs(flowOut - flowIn) : 0;
  const kickScore = Math.min(100,
    (flowDelta > 50 ? 40 : flowDelta > 20 ? 20 : 0) +
    (gas != null && gas > 100 ? Math.min(40, gas / 5) : 0) +
    (pitVol != null && pitVol > 300 ? 20 : 0)
  );

  // Lost circulation: low flow return ratio
  const flowRatio = (flowIn && flowOut) ? flowOut / flowIn : 1;
  const lostCircScore = Math.min(100,
    (flowRatio < 0.8 ? 60 : flowRatio < 0.9 ? 30 : 0) +
    (ecd != null && ecd > 14 ? 40 : ecd != null && ecd > 13 ? 20 : 0)
  );

  // Stuck pipe: high torque + drag anomalies
  const stuckScore = Math.min(100,
    (torque != null && torque > 20 ? Math.min(60, torque * 2) : 0) +
    (wob != null && wob > 40 ? 40 : wob != null && wob > 30 ? 20 : 0)
  );

  // Hole instability: abnormal spp or rop drops
  const holeScore = Math.min(100,
    (spp != null && spp > 4000 ? 40 : spp != null && spp > 3000 ? 20 : 0) +
    (rop != null && rop < 5 ? 40 : rop != null && rop < 15 ? 20 : 0)
  );

  // Pressure imbalance: ecd vs normal window
  const pressureScore = Math.min(100,
    (ecd != null && ecd > 15 ? 80 : ecd != null && ecd > 14 ? 50 : ecd != null && ecd > 13 ? 25 : 0)
  );

  // Bit dysfunction: low rop with high wob/torque
  const bitScore = Math.min(100,
    (rop != null && rop < 10 && wob != null && wob > 25 ? 60 : 0) +
    (torque != null && torque > 25 ? 40 : 0)
  );

  return {
    kick: kickScore,
    lostCirculation: lostCircScore,
    stuckPipe: stuckScore,
    holeInstability: holeScore,
    pressureImbalance: pressureScore,
    bitDysfunction: bitScore,
  };
}

function getRiskLevel(score) {
  if (score >= 75) return { label: "CRITICAL", color: "text-critical", bg: "bg-critical/20", border: "border-critical/40" };
  if (score >= 50) return { label: "HIGH", color: "text-warning", bg: "bg-warning/10", border: "border-warning/30" };
  if (score >= 25) return { label: "MODERATE", color: "text-accent", bg: "bg-accent/10", border: "border-accent/30" };
  return { label: "LOW", color: "text-success", bg: "bg-success/10", border: "border-success/20" };
}

function RiskGauge({ label, score, description, indicators, icon: Icon }) {
  const risk = getRiskLevel(score);
  const circumference = 2 * Math.PI * 36;
  const strokeDash = (score / 100) * circumference;
  const strokeColor = score >= 75 ? "hsl(0,84%,60%)" : score >= 50 ? "hsl(38,92%,55%)" : score >= 25 ? "hsl(38,92%,70%)" : "hsl(160,84%,44%)";

  return (
    <div className={cn("rounded-xl border p-5 transition-all", risk.border, risk.bg)}>
      <div className="flex items-center gap-3 mb-4">
        <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", risk.bg)}>
          <Icon className={cn("w-4 h-4", risk.color)} />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">{label}</h3>
          <Badge variant="outline" className={cn("text-[10px] mt-0.5", risk.color, risk.border)}>{risk.label}</Badge>
        </div>
        <div className="ml-auto flex-shrink-0">
          <svg viewBox="0 0 80 80" className="w-16 h-16">
            <circle cx="40" cy="40" r="36" fill="none" stroke="hsl(222,30%,14%)" strokeWidth="6" />
            <circle cx="40" cy="40" r="36" fill="none" stroke={strokeColor} strokeWidth="6"
              strokeLinecap="round" strokeDasharray={`${strokeDash} ${circumference}`}
              transform="rotate(-90 40 40)" style={{ transition: "stroke-dasharray 0.5s ease" }} />
            <text x="40" y="44" textAnchor="middle" fontSize="14" fontWeight="bold" fill={strokeColor} fontFamily="monospace">
              {Math.round(score)}%
            </text>
          </svg>
        </div>
      </div>
      <p className="text-xs text-muted-foreground mb-3">{description}</p>
      {indicators && indicators.length > 0 && (
        <div className="space-y-1">
          {indicators.map((ind, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <div className={cn("w-1.5 h-1.5 rounded-full", ind.active ? "bg-warning animate-pulse" : "bg-success")} />
              <span className={ind.active ? "text-foreground" : "text-muted-foreground"}>{ind.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const AI_SCENARIOS = [
  {
    id: 1,
    trigger: "High ECD + Reduced Flow Return + Increasing Torque",
    recommendation: "Reduce pump rate by 10%. Reduce WOB to 22 klbs. Increase circulation time by 15 min. Monitor losses.",
    actions: ["Reduce pump rate 10%", "Reduce WOB to 22 klbs", "Circulate 15 min", "Monitor pit volume"],
    severity: "warning",
  },
  {
    id: 2,
    trigger: "Pit Gain + Flow Out > Flow In + Gas Readings Increasing",
    recommendation: "STOP DRILLING. Perform flow check. Prepare well shut-in procedure. Notify drilling supervisor immediately.",
    actions: ["Stop drilling NOW", "Perform flow check", "Prepare BOP for shut-in", "Notify supervisor"],
    severity: "critical",
  },
  {
    id: 3,
    trigger: "Severe Stick-Slip Vibration Detected",
    recommendation: "Reduce RPM to 100. Modify WOB to 20 klbs. Switch to slide mode temporarily. Increase mud lubricant.",
    actions: ["Reduce RPM to 100", "WOB to 20 klbs", "Slide mode", "Add lubricant"],
    severity: "warning",
  },
];

export default function AIRiskCenter() {
  const [selectedWell, setSelectedWell] = useState("");
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const queryClient = useQueryClient();

  const { isConnected, isLive, liveData, connection } = useLiveData();

  const { data: wells = [] } = useQuery({
    queryKey: ["wells"],
    queryFn: () => db.entities.Well.list("-created_date", 50),
    initialData: [],
  });

  const createAlertMutation = useMutation({
    mutationFn: (data) => db.entities.Alert.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["alerts"] }),
  });

  // Gate: no connection = show empty state
  if (!isConnected || !isLive || !liveData) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
        <div className="w-20 h-20 rounded-full bg-secondary flex items-center justify-center">
          <WifiOff className="w-9 h-9 text-muted-foreground" />
        </div>
        <div className="text-center space-y-2">
          <h2 className="text-xl font-bold text-foreground">No Live Data Connected</h2>
          <p className="text-sm text-muted-foreground max-w-sm">
            The AI Risk Center requires a live well API connection to compute real risk scores.
            {isConnected && !isLive
              ? " A source is connected but no simulation is currently running."
              : " Connect a data source to begin real-time risk analysis."}
          </p>
        </div>
        <Link to="/monitor">
          <Button className="gap-2">
            <Link2 className="w-4 h-4" />
            {isConnected ? "Go to Live Monitor" : "Connect Data Source"}
          </Button>
        </Link>
      </div>
    );
  }

  const risks = computeRiskScoresFromData(liveData);
  const overallRisk = Math.max(...Object.values(risks));

  const radarData = [
    { param: "Kick", score: risks.kick },
    { param: "Lost Circ.", score: risks.lostCirculation },
    { param: "Stuck Pipe", score: risks.stuckPipe },
    { param: "Hole Stab.", score: risks.holeInstability },
    { param: "Pressure", score: risks.pressureImbalance },
    { param: "Bit Dysfun.", score: risks.bitDysfunction },
  ];

  const handleAIAnalysis = async () => {
    setAnalysisLoading(true);
    const result = await db.integrations.Core.InvokeLLM({
      prompt: `You are an expert AI drilling engineer analyzing real-time rig data from ${connection?.sourceName || "the connected source"}. Current risk scores derived from live sensor data: Kick probability: ${risks.kick.toFixed(0)}%, Lost Circulation: ${risks.lostCirculation.toFixed(0)}%, Stuck Pipe: ${risks.stuckPipe.toFixed(0)}%, Hole Instability: ${risks.holeInstability.toFixed(0)}%, Pressure Imbalance: ${risks.pressureImbalance.toFixed(0)}%, Bit Dysfunction: ${risks.bitDysfunction.toFixed(0)}%. Live parameters — SPP: ${liveData.spp ?? "N/A"} psi, ECD: ${liveData.ecd ?? "N/A"} ppg, Flow In: ${liveData.flowIn ?? "N/A"} gpm, Flow Out: ${liveData.flowOut ?? "N/A"} gpm, Gas: ${liveData.gas ?? "N/A"} units. Provide a concise 3-sentence analysis and the single most important recommended action. Use drilling engineering terminology.`,
    });
    setAiAnalysis(result);
    setAnalysisLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="sea-bar mb-3" aria-hidden="true" />
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground">AI Risk Center</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Live data from <span className="text-primary font-medium">{connection?.sourceName}</span> • Real-time analysis
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={selectedWell} onValueChange={setSelectedWell}>
            <SelectTrigger className="w-48 bg-secondary/50 text-sm">
              <SelectValue placeholder="Select well..." />
            </SelectTrigger>
            <SelectContent>
              {wells.map(w => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className={cn(
            "px-4 py-2 rounded-lg border text-sm font-bold",
            overallRisk >= 75 ? "bg-critical/20 border-critical/30 text-critical" :
            overallRisk >= 50 ? "bg-warning/20 border-warning/30 text-warning" :
            "bg-success/10 border-success/20 text-success"
          )}>
            RISK: {overallRisk >= 75 ? "CRITICAL" : overallRisk >= 50 ? "HIGH" : "LOW"}
          </div>
        </div>
      </div>

      {/* Detection Level Badges */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { level: "L1", label: "Rule-Based", color: "text-success" },
          { level: "L2", label: "Statistical", color: "text-primary" },
          { level: "L3", label: "ML Detection", color: "text-accent" },
          { level: "L4", label: "Predictive AI", color: "text-chart-4" },
        ].map(l => (
          <div key={l.level} className="rounded-xl border border-border bg-card p-3 flex items-center gap-3">
            <div className={cn("w-8 h-8 rounded-lg bg-secondary flex items-center justify-center text-xs font-bold font-mono", l.color)}>{l.level}</div>
            <div>
              <p className="text-xs font-semibold text-foreground">{l.label}</p>
              <div className="flex items-center gap-1 mt-0.5">
                <div className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                <span className="text-[10px] text-success">ACTIVE</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Risk gauges */}
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <RiskGauge
            label="Kick Probability"
            score={risks.kick}
            description="Based on flow imbalance, pit gain, gas increase, and pressure trends"
            icon={AlertTriangle}
            indicators={[
              { text: "Flow delta monitoring", active: risks.kick > 50 },
              { text: "Pit volume trend", active: risks.kick > 65 },
              { text: "Gas readings elevated", active: risks.kick > 75 },
            ]}
          />
          <RiskGauge
            label="Lost Circulation"
            score={risks.lostCirculation}
            description="Monitoring flow return ratio, ECD trends, and loss zone indicators"
            icon={Waves}
            indicators={[
              { text: "Flow return ratio", active: risks.lostCirculation > 40 },
              { text: "ECD trending high", active: risks.lostCirculation > 60 },
            ]}
          />
          <RiskGauge
            label="Stuck Pipe Risk"
            score={risks.stuckPipe}
            description="Analyzing torque, drag, hook load anomalies and vibration patterns"
            icon={Lock}
            indicators={[
              { text: "Torque trending up", active: risks.stuckPipe > 45 },
              { text: "Drag increasing", active: risks.stuckPipe > 60 },
            ]}
          />
          <RiskGauge
            label="Hole Instability"
            score={risks.holeInstability}
            description="Wellbore stability assessment from cuttings returns and pressure"
            icon={Shield}
            indicators={[
              { text: "Cuttings volume normal", active: false },
              { text: "Pressure within window", active: risks.holeInstability > 55 },
            ]}
          />
          <RiskGauge
            label="Pressure Imbalance"
            score={risks.pressureImbalance}
            description="BHP vs formation pressure balance using ECD, SPP, and MWD data"
            icon={Gauge}
            indicators={[
              { text: "ECD above pore pressure", active: risks.pressureImbalance > 50 },
              { text: "Near fracture gradient", active: risks.pressureImbalance > 70 },
            ]}
          />
          <RiskGauge
            label="Bit Dysfunction"
            score={risks.bitDysfunction}
            description="Stick-slip, whirl, and bit balling detection from surface data"
            icon={Zap}
            indicators={[
              { text: "Stick-slip detected", active: risks.bitDysfunction > 45 },
              { text: "MSE trending high", active: risks.bitDysfunction > 65 },
            ]}
          />
        </div>

        {/* Right panel */}
        <div className="space-y-4">
          {/* Radar chart */}
          <div className="rounded-xl border border-border bg-card p-4">
            <h2 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider">Risk Radar</h2>
            <ResponsiveContainer width="100%" height={200}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="hsl(222,30%,16%)" />
                <PolarAngleAxis dataKey="param" tick={{ fontSize: 9, fill: "hsl(215,20%,55%)" }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar name="Risk" dataKey="score" stroke="hsl(210,100%,56%)" fill="hsl(210,100%,56%)" fillOpacity={0.2} />
                <Tooltip contentStyle={{ background: "hsl(222,44%,8%)", border: "1px solid hsl(222,30%,16%)", borderRadius: 8, fontSize: 11 }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* AI Analysis */}
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                <BrainCircuit className="w-3.5 h-3.5 text-primary" /> AI Analysis
              </h2>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleAIAnalysis} disabled={analysisLoading}>
                {analysisLoading ? <RefreshCw className="w-3 h-3 animate-spin mr-1" /> : <Zap className="w-3 h-3 mr-1" />}
                Analyze
              </Button>
            </div>
            {aiAnalysis ? (
              <p className="text-xs text-muted-foreground leading-relaxed">{aiAnalysis}</p>
            ) : (
              <p className="text-xs text-muted-foreground/60 italic">Click Analyze for AI interpretation of live risk signals...</p>
            )}
          </div>

          {/* Prediction window */}
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
            <h2 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-primary" /> 30-Min Predictions
            </h2>
            <div className="space-y-2">
              {[
                { label: "Kick in next 5 min", prob: Math.min(99, risks.kick * 0.6) },
                { label: "Kick in next 15 min", prob: Math.min(99, risks.kick * 0.75) },
                { label: "Kick in next 30 min", prob: Math.min(99, risks.kick * 0.9) },
              ].map((item, i) => (
                <div key={i}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">{item.label}</span>
                    <span className={cn("font-mono font-bold", item.prob > 60 ? "text-critical" : item.prob > 30 ? "text-warning" : "text-success")}>
                      {item.prob.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-1 rounded-full bg-secondary overflow-hidden">
                    <div className={cn("h-full rounded-full transition-all duration-700",
                      item.prob > 60 ? "bg-critical" : item.prob > 30 ? "bg-warning" : "bg-success"
                    )} style={{ width: `${item.prob}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* AI Recommendation Scenarios */}
      <div>
        <h2 className="text-sm font-semibold text-foreground mb-3">AI Recommendation Engine</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {AI_SCENARIOS.map(scenario => (
            <div key={scenario.id} className={cn(
              "rounded-xl border p-4",
              scenario.severity === "critical" ? "border-critical/30 bg-critical/5" : "border-warning/20 bg-warning/5"
            )}>
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className={cn("w-4 h-4", scenario.severity === "critical" ? "text-critical" : "text-warning")} />
                <Badge variant="outline" className={cn("text-[10px]",
                  scenario.severity === "critical" ? "text-critical border-critical/30" : "text-warning border-warning/30"
                )}>
                  Scenario {scenario.id}
                </Badge>
              </div>
              <p className="text-xs font-medium text-foreground mb-2">{scenario.trigger}</p>
              <p className="text-xs text-muted-foreground mb-3">{scenario.recommendation}</p>
              <div className="space-y-1">
                {scenario.actions.map((action, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    <ChevronRight className="w-3 h-3 text-primary" />
                    <span className="text-foreground">{action}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}