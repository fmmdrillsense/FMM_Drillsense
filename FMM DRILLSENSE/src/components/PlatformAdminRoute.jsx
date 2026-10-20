import { Navigate, Outlet } from "react-router-dom";
import { useIsPlatformAdmin } from "@/lib/platform";

/** Only FMM DrillSense platform administrators may pass. Customers are sent back to their dashboard. */
export default function PlatformAdminRoute() {
  const { data: isAdmin, isLoading } = useIsPlatformAdmin();
  if (isLoading) return <div className="py-20 text-center text-sm text-muted-foreground">Checking access…</div>;
  return isAdmin ? <Outlet /> : <Navigate to="/" replace />;
}
