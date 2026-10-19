import { cn } from "@/lib/utils";

const isMissing = (value) => value === null || value === undefined || value === "" || value === "—" || (typeof value === "number" && !Number.isFinite(value));

const variantStyles = {
  default: "border-border",
  primary: "border-border",
  success: "border-border",
  warning: "border-warning/50",
  critical: "border-critical/50",
};

/**
 * Operational metric card. Missing values render as "Unavailable" – never as zero.
 * `trend` is accepted for backwards compatibility but no arrow is drawn: the card
 * only shows a direction when the caller provides an explicit, data-backed label.
 */
export default function KpiCard({ title, value, unit, icon: Icon, meta, trendLabel, variant = "default", className }) {
  const missing = isMissing(value);
  const secondary = meta ?? trendLabel;
  return (
    <div className={cn("flex min-h-[112px] flex-col justify-between rounded-lg border bg-card p-4", variantStyles[variant] || variantStyles.default, className)}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</span>
        {Icon && <Icon className="h-4 w-4 flex-shrink-0 text-gray-400" aria-hidden="true" />}
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        {missing ? (
          <span className="text-base font-medium text-muted-foreground">Unavailable</span>
        ) : (
          <>
            <span className={cn("font-mono text-2xl font-semibold tracking-tight", variant === "critical" ? "text-critical" : variant === "warning" ? "text-warning" : "text-foreground")}>{value}</span>
            {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
          </>
        )}
      </div>
      {secondary && <p className="mt-1.5 truncate text-xs text-muted-foreground">{secondary}</p>}
    </div>
  );
}
