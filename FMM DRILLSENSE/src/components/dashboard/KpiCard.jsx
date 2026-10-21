import { cn } from "@/lib/utils";

const isMissing = (value) => value === null || value === undefined || value === "" || value === "—" || (typeof value === "number" && !Number.isFinite(value));

const bars = {
  default: "from-sea-glow to-primary",
  primary: "from-sea-glow to-primary",
  success: "from-success to-success",
  warning: "from-warning to-warning",
  critical: "from-critical to-critical",
};
const borders = { warning: "border-warning/40", critical: "border-critical/50" };

/**
 * Operational metric tile. Missing values render as "Unavailable", never as zero.
 * `trend` is accepted for backwards compatibility but no arrow is drawn: the tile only shows
 * a direction when the caller provides an explicit, data-backed label.
 */
export default function KpiCard({ title, value, unit, icon: Icon, meta, trendLabel, variant = "default", className }) {
  const missing = isMissing(value);
  const secondary = meta ?? trendLabel;
  return (
    <div className={cn("group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-xl border bg-card p-4 pl-5 shadow-panel transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift", borders[variant] || "border-border", className)}>
      <span className={cn("absolute inset-y-0 left-0 w-1 bg-gradient-to-b", bars[variant] || bars.default)} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{title}</span>
        {Icon && (
          <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-accent text-primary" aria-hidden="true">
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        {missing ? (
          <span className="text-base font-medium text-muted-foreground">Unavailable</span>
        ) : (
          <>
            <span className={cn("font-mono text-[1.65rem] font-semibold leading-none tracking-tight", variant === "critical" ? "text-critical" : variant === "warning" ? "text-warning" : "text-primary")}>{value}</span>
            {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
          </>
        )}
      </div>
      {secondary && <p className="mt-2 truncate text-xs text-muted-foreground">{secondary}</p>}
    </div>
  );
}
