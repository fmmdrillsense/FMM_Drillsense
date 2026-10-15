import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, MapPin } from "lucide-react";
import { Link } from "react-router-dom";

const statusConfig = {
  drilling: { color: "bg-success/20 text-success border-success/30", label: "Drilling" },
  tripping: { color: "bg-primary/20 text-primary border-primary/30", label: "Tripping" },
  casing: { color: "bg-accent/20 text-accent border-accent/30", label: "Casing" },
  cementing: { color: "bg-chart-4/20 text-chart-4 border-chart-4/30", label: "Cementing" },
  completed: { color: "bg-muted text-muted-foreground border-border", label: "Completed" },
  suspended: { color: "bg-warning/20 text-warning border-warning/30", label: "Suspended" },
  abandoned: { color: "bg-critical/20 text-critical border-critical/30", label: "Abandoned" },
};

const riskConfig = {
  low: "bg-success/10 text-success",
  moderate: "bg-warning/10 text-warning",
  high: "bg-critical/10 text-critical",
  critical: "bg-critical text-white",
};

export default function WellStatusCard({ well }) {
  const status = statusConfig[well.status] || statusConfig.drilling;
  const depthProgress = well.target_depth_ft ? ((well.current_depth_ft || 0) / well.target_depth_ft * 100).toFixed(0) : 0;

  return (
    <div className="group rounded-xl border border-border bg-card p-4 hover:border-primary/30 transition-all duration-200 hover:shadow-lg hover:shadow-primary/5">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{well.name}</h3>
          <div className="flex items-center gap-1 mt-0.5">
            <MapPin className="w-3 h-3 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">{well.field}</span>
          </div>
        </div>
        <Badge variant="outline" className={cn("text-[10px] font-semibold", status.color)}>
          {status.label}
        </Badge>
      </div>

      {/* Depth progress */}
      <div className="mb-3">
        <div className="flex justify-between text-xs text-muted-foreground mb-1">
          <span>{(well.current_depth_ft || 0).toLocaleString()} ft</span>
          <span>{(well.target_depth_ft || 0).toLocaleString()} ft</span>
        </div>
        <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all duration-500"
            style={{ width: `${Math.min(depthProgress, 100)}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {well.mud_weight_ppg && (
            <span className="text-xs font-mono text-muted-foreground">{well.mud_weight_ppg} ppg</span>
          )}
          <Badge variant="secondary" className={cn("text-[10px]", riskConfig[well.risk_level] || riskConfig.low)}>
            {well.risk_level || "low"} risk
          </Badge>
        </div>
        <Link to={`/wells?id=${well.id}`} className="opacity-0 group-hover:opacity-100 transition-opacity">
          <ArrowRight className="w-4 h-4 text-primary" />
        </Link>
      </div>
    </div>
  );
}