import { cn } from "@/lib/utils";
import { ArrowRight, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { WELL_STATUS, RISK_STYLE } from "@/lib/operationalStatus";

const num = (value) => (value === null || value === undefined || value === "" ? null : Number.isFinite(Number(value)) ? Number(value) : null);

export default function WellStatusCard({ well }) {
  const status = WELL_STATUS[well.status] || { label: well.status || "Status unknown", dot: "bg-gray-400" };
  const current = num(well.current_depth_ft);
  const target = num(well.target_depth_ft);
  const progress = current != null && target ? Math.min(100, Math.max(0, (current / target) * 100)) : null;

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-foreground">{well.name}</h3>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3" aria-hidden="true" /> {well.field || "Field not set"}
          </p>
        </div>
        <span className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-md border border-border px-2 py-0.5 text-xs font-medium text-foreground">
          <span className={cn("h-1.5 w-1.5 rounded-full", status.dot)} aria-hidden="true" /> {status.label}
        </span>
      </div>

      <div className="mt-3">
        <div className="mb-1 flex justify-between text-xs text-muted-foreground">
          <span>{current != null ? `${current.toLocaleString()} ft` : "Depth unavailable"}</span>
          <span>{target != null ? `Target ${target.toLocaleString()} ft` : "Target not set"}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
          {progress != null && <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {well.mud_weight_ppg != null && well.mud_weight_ppg !== "" && <span className="font-mono text-xs text-muted-foreground">{well.mud_weight_ppg} ppg</span>}
          {well.risk_level ? (
            <span className={cn("rounded-md border px-2 py-0.5 text-xs font-medium capitalize", RISK_STYLE[well.risk_level] || "border-border text-foreground")}>{well.risk_level} risk</span>
          ) : (
            <span className="text-xs text-muted-foreground">Risk not assessed</span>
          )}
        </div>
        <Link to={`/wells?id=${well.id}`} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover">
          Open <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
