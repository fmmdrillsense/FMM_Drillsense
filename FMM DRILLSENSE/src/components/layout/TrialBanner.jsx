import { Link } from "react-router-dom";
import { AlertTriangle, Clock } from "lucide-react";
import { useEntitlements } from "@/lib/platform";
import { cn } from "@/lib/utils";

/** Conversion nudge: shows trial countdown, or a read-only warning once the trial has ended. */
export default function TrialBanner() {
  const { data: ent } = useEntitlements();
  if (!ent) return null;
  const expired = ent.read_only;
  const trialing = ent.status === "trial" && !expired;
  if (!expired && !trialing) return null;
  const Icon = expired ? AlertTriangle : Clock;
  return (
    <div role="status" className={cn("flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-sm sm:px-6 lg:px-8", expired ? "border-warning/40 bg-warning/5 text-warning" : "border-primary/20 bg-accent text-accent-foreground")}>
      <span className="flex items-center gap-2"><Icon className="h-4 w-4" aria-hidden="true" />
        {expired ? "Your trial has ended. Your workspace is read-only until you choose a plan." : `Free trial: ${ent.trial_days_left} day${ent.trial_days_left === 1 ? "" : "s"} left.`}</span>
      <Link to="/billing" className="font-medium underline underline-offset-2">{expired ? "Choose a plan" : "View plans"}</Link>
    </div>
  );
}
