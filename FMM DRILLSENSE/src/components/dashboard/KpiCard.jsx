import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export default function KpiCard({ title, value, unit, trend, trendLabel, icon: Icon, variant = "default" }) {
  const variantStyles = {
    default: "border-border",
    success: "border-success/30 bg-success/5",
    warning: "border-warning/30 bg-warning/5",
    critical: "border-critical/30 bg-critical/5",
    primary: "border-primary/30 bg-primary/5",
  };

  const TrendIcon = trend > 0 ? TrendingUp : trend < 0 ? TrendingDown : Minus;
  const trendColor = trend > 0 ? "text-success" : trend < 0 ? "text-critical" : "text-muted-foreground";

  return (
    <div className={cn(
      "rounded-xl border bg-card p-4 transition-all duration-200 hover:shadow-lg hover:shadow-primary/5",
      variantStyles[variant]
    )}>
      <div className="flex items-start justify-between mb-3">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</span>
        {Icon && (
          <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center">
            <Icon className="w-4 h-4 text-muted-foreground" />
          </div>
        )}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-2xl font-bold text-foreground font-mono tracking-tight">{value}</span>
        {unit && <span className="text-xs text-muted-foreground font-medium">{unit}</span>}
      </div>
      {trendLabel && (
        <div className="flex items-center gap-1.5 mt-2">
          <TrendIcon className={cn("w-3 h-3", trendColor)} />
          <span className={cn("text-xs font-medium", trendColor)}>{trendLabel}</span>
        </div>
      )}
    </div>
  );
}