import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { useEntitlements } from "@/lib/platform";

/** Shown only when a paid plan has lapsed and the workspace has gone read-only. The free plan never expires. */
export default function TrialBanner() {
  const { data: ent } = useEntitlements();
  if (!ent?.read_only) return null;
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-2 border-b border-warning/40 bg-warning/5 px-4 py-2 text-sm text-warning sm:px-6 lg:px-8">
      <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4" aria-hidden="true" />Your paid plan has lapsed, so the workspace is read-only. Your data is safe.</span>
      <Link to="/billing" className="font-medium underline underline-offset-2">Renew plan</Link>
    </div>
  );
}
