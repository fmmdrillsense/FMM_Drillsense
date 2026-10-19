import { cn } from "@/lib/utils";
import { AlertTriangle, AlertOctagon, Info, ShieldAlert, ShieldCheck } from "lucide-react";
import { format } from "date-fns";
import { prioritizeAlerts } from "@/lib/operationalStatus";

const severityConfig = {
  emergency: { icon: ShieldAlert, label: "Emergency", text: "text-critical", rail: "bg-critical" },
  critical: { icon: AlertOctagon, label: "Critical", text: "text-critical", rail: "bg-critical" },
  warning: { icon: AlertTriangle, label: "Warning", text: "text-warning", rail: "bg-warning" },
  info: { icon: Info, label: "Info", text: "text-gray-600", rail: "bg-gray-300" },
};

const timeOf = (alert) => {
  const value = alert?.created_date || alert?.created_at;
  const time = value ? new Date(value).getTime() : NaN;
  return Number.isFinite(time) ? time : 0;
};

export default function AlertsFeed({ alerts = [], maxItems = 6 }) {
  const displayAlerts = prioritizeAlerts(alerts).slice(0, maxItems);

  if (displayAlerts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
        <ShieldCheck className="mb-2 h-6 w-6 text-gray-400" aria-hidden="true" />
        <p className="text-sm">No active alerts recorded</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {displayAlerts.map((alert) => {
        const config = severityConfig[alert.severity] || severityConfig.info;
        const Icon = config.icon;
        const created = timeOf(alert);
        return (
          <li key={alert.id} className="relative flex items-start gap-3 py-3 pl-3 pr-1">
            <span className={cn("absolute inset-y-3 left-0 w-[3px] rounded", config.rail)} aria-hidden="true" />
            <Icon className={cn("mt-0.5 h-4 w-4 flex-shrink-0", config.text)} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium leading-snug text-foreground">{alert.title || "Untitled alert"}</p>
                <span className={cn("flex-shrink-0 text-[11px] font-semibold uppercase tracking-wide", config.text)}>{config.label}</span>
              </div>
              {alert.description && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{alert.description}</p>}
              <p className="mt-1 text-xs text-muted-foreground">
                {alert.well_name || "Unassigned well"}
                {created ? ` · ${format(new Date(created), "MMM d, HH:mm")}` : ""}
                {alert.ai_confidence != null && alert.ai_confidence !== "" ? ` · Model estimate ${alert.ai_confidence}%` : ""}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
