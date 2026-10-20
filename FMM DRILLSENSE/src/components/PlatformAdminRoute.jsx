import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { useIsPlatformAdmin } from "@/lib/platform";

const AdminLoading = () => <div className="py-20 text-center text-sm text-muted-foreground">Checking access…</div>;

/** Owner console guard. Access is decided by the database (is_platform_admin RPC), never by an editable profile field. */
export default function PlatformAdminRoute() {
  const { isAuthenticated, isLoadingAuth, authChecked } = useAuth();
  const { data: isAdmin, isLoading } = useIsPlatformAdmin();
  if (isLoadingAuth || !authChecked || isLoading) return <AdminLoading />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return isAdmin ? <Outlet /> : <Navigate to="/" replace />;
}
