import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Gauge, CheckCircle, Clock, ThumbsUp, ThumbsDown, Shield, RefreshCw, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { useLiveData } from "@/lib/LiveDataContext";
import PageHeader from "@/components/layout/PageHeader";
import db from "@/lib/db";

const typeConfig={rop_optimization:{label:"ROP Optimization"},mud_weight_adjustment:{label:"Mud Weight / ECD"},hydraulics_optimization:{label:"Hydraulics"},torque_management:{label:"Torque Management"},choke_control:{label:"Choke / Pressure"}};
const statusConfig={pending:{icon:Clock,label:"Pending review",color:"border-warning/30 bg-warning/5 text-warning"},approved:{icon:ThumbsUp,label:"Approved by engineer",color:"border-success/30 bg-success/5 text-success"},applied:{icon:CheckCircle,label:"Applied",color:"border-border bg-secondary text-foreground"},rejected:{icon:ThumbsDown,label:"Rejected",color:"border-critical/30 bg-critical/5 text-critical"}};
const riskColors={low:"border-success/30 text-success",moderate:"border-warning/30 text-warning",high:"border-critical/30 text-critical"};

// Recommendation rules are unchanged: thresholds and wording are engineering logic, not presentation.
function buildRecommendations(p,wellName,existing){if(!p)return[];const out=[];const have=new Set(existing.filter(x=>x.status==="pending").map(x=>x.signature));const add=(signature,rec)=>{if(!have.has(signature))out.push({signature,well_name:wellName||"Active Well",status:"pending",created_date:new Date().toISOString(),ai_confidence:null,risk_assessment:"low",...rec});};if(p.ecd!=null&&p.ecd>1.7)add("ecd_high",{type:"mud_weight_adjustment",recommendation:"ECD is elevated; verify the operating window and review flow rate with the drilling engineer.",current_value:`${p.ecd.toFixed(2)} SG`,recommended_value:"Review against approved fracture margin",expected_improvement:"Reduce loss risk",risk_assessment:p.ecd>1.85?"high":"moderate"});if(p.rop!=null&&p.wob!=null&&p.rop<8&&p.wob>150)add("rop_low",{type:"rop_optimization",recommendation:"ROP is low at high WOB; review bit condition and drilling parameters before changing setpoints.",current_value:`ROP ${p.rop.toFixed(1)} m/h @ WOB ${p.wob.toFixed(0)} kN`,recommended_value:"Engineering review required",expected_improvement:"Potential ROP recovery",risk_assessment:"moderate"});if(p.torque!=null&&p.torque>35)add("torque_high",{type:"torque_management",recommendation:"Surface torque is elevated; review torque/drag trend and hole-cleaning indicators.",current_value:`${p.torque.toFixed(1)} kNm`,recommended_value:"Review against well baseline",expected_improvement:"Lower dysfunction risk",risk_assessment:p.torque>45?"high":"moderate"});return out;}

export default function Optimization() {
  const [tab, setTab] = useState("pending");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [updateError, setUpdateError] = useState(null);
  const { liveData, hiRateTick, connection, isLive } = useLiveData();
  const p = hiRateTick || liveData;

  const reload = () =>
    db.entities.DrillingOptimization.list("-created_date", 200)
      .then((rows) => { setItems(rows); setLoadError(null); })
      .catch((e) => { console.error(e); setItems([]); setLoadError(e.message || "Recommendations could not be loaded"); })
      .finally(() => setLoading(false));

  useEffect(() => { reload(); }, []);

  useEffect(() => {
    if (!isLive || !p) return;
    const fresh = buildRecommendations(p, connection?.wellName || connection?.sourceName, items);
    if (!fresh.length) return;
    Promise.all(fresh.map((x) => db.entities.DrillingOptimization.create(x))).then(reload).catch((e) => console.error("Could not persist recommendation", e));
  }, [p?.time, isLive]);

  const update = async (id, patch) => {
    try {
      setUpdateError(null);
      await db.entities.DrillingOptimization.update(id, patch);
      await reload();
    } catch (e) {
      console.error(e);
      setUpdateError(e.message || "The recommendation could not be updated");
    }
  };

  const visible = useMemo(() => (tab === "all" ? items : items.filter((i) => i.status === tab)), [items, tab]);
  const counts = useMemo(() => items.reduce((acc, item) => ({ ...acc, [item.status]: (acc[item.status] || 0) + 1 }), {}), [items]);

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6">
      <PageHeader
        title="Optimization"
        description="Rule-based recommendations generated from live measurements and stored for review. A recommendation is not a decision: approval records engineer intent, and Applied records execution, not proof of success."
        actions={<Button size="sm" variant="outline" onClick={() => { setLoading(true); reload(); }}><RefreshCw className="h-3.5 w-3.5" />Refresh</Button>}
      />

      {!isLive && (
        <div className="flex items-start gap-3 rounded-md border border-border bg-secondary px-4 py-3 text-sm text-foreground">
          <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-gray-500" aria-hidden="true" />
          <p>No live measurements are being received, so no new recommendations are generated. Stored recommendations remain available for review below.</p>
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="pending">Pending{counts.pending ? ` (${counts.pending})` : ""}</TabsTrigger>
          <TabsTrigger value="approved">Approved{counts.approved ? ` (${counts.approved})` : ""}</TabsTrigger>
          <TabsTrigger value="applied">Applied{counts.applied ? ` (${counts.applied})` : ""}</TabsTrigger>
          <TabsTrigger value="rejected">Rejected{counts.rejected ? ` (${counts.rejected})` : ""}</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>

      {updateError && <div role="alert" className="rounded-md border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical">{updateError}</div>}

      {loading ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground">Loading recommendations…</div>
      ) : loadError ? (
        <div role="alert" className="rounded-lg border border-critical/30 bg-critical/5 py-16 text-center text-sm text-critical">{loadError}</div>
      ) : visible.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center">
          <Gauge className="mx-auto mb-3 h-6 w-6 text-gray-400" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">No recommendations in this view</p>
          <p className="mt-1 text-sm text-muted-foreground">{isLive ? "Recommendations appear when live measurements cross the review rules." : "Connect a live data source to generate reviewable recommendations."}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((opt) => {
            const type = typeConfig[opt.type] || { label: opt.type || "Recommendation" };
            const status = statusConfig[opt.status] || statusConfig.pending;
            const Icon = status.icon;
            return (
              <article key={opt.id} className="rounded-lg border border-border bg-card p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Recommendation · {type.label}</p>
                    <h3 className="mt-1 text-sm font-semibold text-foreground">{opt.recommendation}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {opt.well_name || "Unknown well"}
                      {opt.created_date ? ` · ${format(new Date(opt.created_date), "MMM d, HH:mm:ss")}` : ""}
                    </p>
                  </div>
                  <span className={cn("inline-flex flex-shrink-0 items-center gap-1 self-start rounded-md border px-2 py-0.5 text-xs font-medium", status.color)}>
                    <Icon className="h-3 w-3" aria-hidden="true" />{status.label}
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {opt.current_value && (
                    <div className="rounded-md border border-border bg-white px-3 py-2">
                      <dt className="text-xs text-muted-foreground">Measured value</dt>
                      <dd className="mt-0.5 font-mono text-sm font-medium text-foreground">{opt.current_value}</dd>
                    </div>
                  )}
                  {opt.recommended_value && (
                    <div className="rounded-md border border-dashed border-gray-300 px-3 py-2">
                      <dt className="text-xs text-muted-foreground">Suggested target</dt>
                      <dd className="mt-0.5 font-mono text-sm text-foreground">{opt.recommended_value}</dd>
                    </div>
                  )}
                  {opt.expected_improvement && (
                    <div className="rounded-md border border-dashed border-gray-300 px-3 py-2">
                      <dt className="text-xs text-muted-foreground">Expected effect (unverified)</dt>
                      <dd className="mt-0.5 text-sm text-foreground">{opt.expected_improvement}</dd>
                    </div>
                  )}
                </dl>

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <span className="text-xs text-muted-foreground">Confidence: <span className="font-mono text-foreground">{opt.ai_confidence == null ? "unvalidated" : `${opt.ai_confidence}%`}</span></span>
                  <span className={cn("inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium capitalize", riskColors[opt.risk_assessment] || "border-border text-foreground")}>
                    <Shield className="h-3 w-3" aria-hidden="true" />{opt.risk_assessment || "unknown"} risk
                  </span>
                </div>

                {opt.status === "pending" && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => update(opt.id, { status: "approved" })}><ThumbsUp className="h-3.5 w-3.5" />Approve</Button>
                    <Button size="sm" variant="outline" className="text-critical" onClick={() => update(opt.id, { status: "rejected" })}><ThumbsDown className="h-3.5 w-3.5" />Reject</Button>
                  </div>
                )}
                {opt.status === "approved" && (
                  <Button size="sm" variant="outline" className="mt-4" onClick={() => update(opt.id, { status: "applied" })}><CheckCircle className="h-3.5 w-3.5" />Mark applied</Button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
