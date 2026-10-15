import { useEffect, useMemo, useState } from "react";
import NoConnectionGate from "@/components/NoConnectionGate";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Zap, CheckCircle, XCircle, Clock, ThumbsUp, ThumbsDown,
  TrendingUp, Shield, RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { useLiveData } from "@/lib/LiveDataContext";

const STORAGE_KEY = "ds_optimizations_v2";

const typeConfig = {
  rop_optimization:        { label: "ROP Optimization" },
  mud_weight_adjustment:   { label: "Mud Weight / ECD" },
  hydraulics_optimization: { label: "Hydraulics" },
  torque_management:       { label: "Torque Management" },
  hookload_check:          { label: "Hookload / Tripping" },
  choke_control:           { label: "Choke / Pressure" },
  hole_cleaning:           { label: "Hole Cleaning" },
};

const statusConfig = {
  pending:  { icon: Clock,      label: "Pending",  color: "bg-warning/10 text-warning border-warning/20" },
  approved: { icon: ThumbsUp,   label: "Approved", color: "bg-success/10 text-success border-success/20" },
  applied:  { icon: CheckCircle,label: "Applied",  color: "bg-primary/10 text-primary border-primary/20" },
  rejected: { icon: ThumbsDown, label: "Rejected", color: "bg-critical/10 text-critical border-critical/20" },
  expired:  { icon: XCircle,    label: "Expired",  color: "bg-muted text-muted-foreground border-border" },
};

const riskColors = {
  low:      "bg-success/10 text-success",
  moderate: "bg-warning/10 text-warning",
  high:     "bg-critical/10 text-critical",
};

function loadStore() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
}
function saveStore(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

// Generate live recommendations from current readings. Each rule is rate-limited
// per signature so the same recommendation isn't appended every poll.
function buildRecommendations(p, wellName, existing) {
  if (!p) return [];
  const out = [];
  const have = new Set(existing.filter(x => x.status === "pending").map(x => x.signature));

  const add = (sig, rec) => {
    if (have.has(sig)) return;
    out.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      signature: sig,
      well_name: wellName || "Active Well",
      status: "pending",
      created_date: new Date().toISOString(),
      ai_confidence: 80,
      risk_assessment: "low",
      ...rec,
    });
  };

  // ECD high → reduce mud weight / flow
  if (p.ecd != null && p.ecd > 1.70) {
    add("ecd_high", {
      type: "mud_weight_adjustment",
      recommendation: "ECD trending toward fracture window — reduce flow rate or trim mud weight",
      current_value: `${p.ecd.toFixed(2)} SG`,
      recommended_value: "≤ 1.65 SG",
      expected_improvement: "Avoid lost circulation",
      risk_assessment: p.ecd > 1.85 ? "high" : "moderate",
      ai_confidence: 88,
    });
  }

  // Low ROP with high WOB → bit may be worn
  if (p.rop != null && p.wob != null && p.rop < 8 && p.wob > 150) {
    add("rop_low", {
      type: "rop_optimization",
      recommendation: "Low ROP at high WOB — consider RPM increase or bit inspection",
      current_value: `ROP ${p.rop.toFixed(1)} m/h @ WOB ${p.wob.toFixed(0)} kN`,
      recommended_value: "RPM +15–20 / pull for bit inspection",
      expected_improvement: "+15–30% ROP",
      risk_assessment: "moderate",
      ai_confidence: 76,
    });
  }

  // High torque
  if (p.torque != null && p.torque > 35) {
    add("torque_high", {
      type: "torque_management",
      recommendation: "Surface torque elevated — back-ream, sweep hole, watch for pack-off",
      current_value: `${p.torque.toFixed(1)} kNm`,
      recommended_value: "≤ 30 kNm",
      expected_improvement: "Lower stuck-pipe risk",
      risk_assessment: p.torque > 45 ? "high" : "moderate",
      ai_confidence: 82,
    });
  }

  // Flow delta positive (potential influx)
  if (p.flowDelta != null && p.flowDelta > 30) {
    add("flow_delta_high", {
      type: "choke_control",
      recommendation: "Flow Out > Flow In — flow check and prepare to shut in if confirmed",
      current_value: `Δ ${p.flowDelta.toFixed(0)} L/min`,
      recommended_value: "Δ ≈ 0 (flow check)",
      expected_improvement: "Early kick detection",
      risk_assessment: p.flowDelta > 57 ? "high" : "moderate",
      ai_confidence: 90,
    });
  }

  // SPP very high
  if (p.spp != null && p.spp > 280) {
    add("spp_high", {
      type: "hydraulics_optimization",
      recommendation: "Standpipe pressure high — check for plugged jets / pack-off, trim flow",
      current_value: `${p.spp.toFixed(0)} bar`,
      recommended_value: "≤ 250 bar",
      expected_improvement: "Reduced pump wear, lower ECD",
      risk_assessment: "moderate",
      ai_confidence: 78,
    });
  }

  return out;
}

export default function Optimization() {
  const [tab, setTab] = useState("pending");
  const [items, setItems] = useState(() => loadStore());
  const { liveData, hiRateTick, connection, isLive } = useLiveData();
  const p = hiRateTick || liveData;

  // Auto-generate recommendations from live data
  useEffect(() => {
    if (!isLive || !p) return;
    const fresh = buildRecommendations(p, connection?.wellName || connection?.sourceName, items);
    if (fresh.length) {
      const next = [...fresh, ...items].slice(0, 200);
      setItems(next);
      saveStore(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.time, isLive]);

  const update = (id, patch) => {
    const next = items.map(it => it.id === id ? { ...it, ...patch } : it);
    setItems(next);
    saveStore(next);
  };

  const clearAll = () => { setItems([]); saveStore([]); };

  const visible = useMemo(() => {
    if (tab === "all") return items;
    return items.filter(i => i.status === tab);
  }, [items, tab]);

  return (
    <NoConnectionGate>
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Drilling Optimization</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Live AI recommendations generated from streaming sensor data. Approve to track, then mark Applied once executed.
          </p>
        </div>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={clearAll}>
          <RefreshCw className="w-3.5 h-3.5" /> Clear history
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-secondary">
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="approved">Approved</TabsTrigger>
          <TabsTrigger value="applied">Applied</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="text-center py-16">
            <Zap className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              {isLive ? "No recommendations yet — drilling parameters are within normal ranges." : "Connect a live data source to begin generating recommendations."}
            </p>
          </div>
        ) : (
          visible.map(opt => {
            const type = typeConfig[opt.type] || { label: opt.type };
            const status = statusConfig[opt.status] || statusConfig.pending;
            const StatusIcon = status.icon;
            return (
              <div key={opt.id} className="rounded-xl border border-border bg-card p-5 hover:border-primary/20 transition-all">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Zap className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">{opt.recommendation}</h3>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-xs font-medium text-primary">{type.label}</span>
                          <span className="text-xs text-muted-foreground">• {opt.well_name}</span>
                          <span className="text-xs text-muted-foreground">• {format(new Date(opt.created_date), "MMM d, HH:mm:ss")}</span>
                        </div>
                      </div>
                      <Badge variant="outline" className={cn("text-[10px] flex items-center gap-1", status.color)}>
                        <StatusIcon className="w-3 h-3" />{status.label}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4">
                      {opt.current_value && (
                        <div className="p-2.5 rounded-lg bg-secondary/50">
                          <span className="text-[10px] text-muted-foreground uppercase">Current</span>
                          <p className="text-xs font-mono font-medium text-foreground mt-0.5">{opt.current_value}</p>
                        </div>
                      )}
                      {opt.recommended_value && (
                        <div className="p-2.5 rounded-lg bg-primary/5 border border-primary/10">
                          <span className="text-[10px] text-primary uppercase">Recommended</span>
                          <p className="text-xs font-mono font-medium text-foreground mt-0.5">{opt.recommended_value}</p>
                        </div>
                      )}
                      {opt.expected_improvement && (
                        <div className="p-2.5 rounded-lg bg-success/5">
                          <div className="flex items-center gap-1">
                            <TrendingUp className="w-3 h-3 text-success" />
                            <span className="text-[10px] text-success uppercase">Improvement</span>
                          </div>
                          <p className="text-xs font-mono font-medium text-foreground mt-0.5">{opt.expected_improvement}</p>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3 mt-3 flex-wrap">
                      <span className="text-xs font-mono text-primary">AI {opt.ai_confidence}%</span>
                      <Badge variant="secondary" className={cn("text-[10px]", riskColors[opt.risk_assessment])}>
                        <Shield className="w-3 h-3 mr-1" />{opt.risk_assessment} risk
                      </Badge>
                    </div>

                    {opt.status === "pending" && (
                      <div className="flex gap-2 mt-4">
                        <Button size="sm" className="h-7 text-xs"
                          onClick={() => update(opt.id, { status: "approved" })}>
                          <ThumbsUp className="w-3 h-3 mr-1" /> Approve
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 text-xs text-critical"
                          onClick={() => update(opt.id, { status: "rejected" })}>
                          <ThumbsDown className="w-3 h-3 mr-1" /> Reject
                        </Button>
                      </div>
                    )}
                    {opt.status === "approved" && (
                      <div className="flex gap-2 mt-4">
                        <Button size="sm" className="h-7 text-xs"
                          onClick={() => update(opt.id, { status: "applied" })}>
                          <CheckCircle className="w-3 h-3 mr-1" /> Mark Applied
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
    </NoConnectionGate>
  );
}
