import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, AlertOctagon, Info, ShieldAlert } from "lucide-react";
import { format } from "date-fns";

const severityConfig = {
  info: { icon: Info, color: "text-primary", bg: "bg-primary/10", border: "border-primary/20" },
  warning: { icon: AlertTriangle, color: "text-warning", bg: "bg-warning/10", border: "border-warning/20" },
  critical: { icon: AlertOctagon, color: "text-critical", bg: "bg-critical/10", border: "border-critical/20" },
  emergency: { icon: ShieldAlert, color: "text-critical", bg: "bg-critical/20", border: "border-critical/30" },
};

export default function AlertsFeed({ alerts = [], maxItems = 6 }) {
  const displayAlerts = alerts.slice(0, maxItems);

  if (displayAlerts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <ShieldAlert className="w-8 h-8 mb-2 opacity-40" />
        <p className="text-sm">No active alerts</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {displayAlerts.map((alert) => {
        const config = severityConfig[alert.severity] || severityConfig.info;
        const Icon = config.icon;
        return (
          <div
            key={alert.id}
            className={cn(
              "flex items-start gap-3 p-3 rounded-lg border transition-colors",
              config.bg, config.border,
              alert.severity === "emergency" && "animate-pulse-glow"
            )}
          >
            <Icon className={cn("w-4 h-4 mt-0.5 flex-shrink-0", config.color)} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground truncate">{alert.title}</span>
                <Badge variant="outline" className={cn("text-[10px] flex-shrink-0", config.color)}>
                  {alert.severity}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">{alert.description}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] text-muted-foreground">{alert.well_name}</span>
                {alert.ai_confidence && (
                  <span className="text-[10px] font-mono text-primary">AI {alert.ai_confidence}%</span>
                )}
                <span className="text-[10px] text-muted-foreground">
                  {alert.created_date ? format(new Date(alert.created_date), "HH:mm") : ""}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}