import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";

const AdminLoading = () => <div className="fixed inset-0 flex items-center justify-center bg-slate-950"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-700 border-t-cyan-400" /></div>;

export default function PlatformAdminRoute() {
  const { user, isAuthenticated, isLoadingAuth, authChecked } = useAuth();
  if (isLoadingAuth || !authChecked) return <AdminLoading />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!["admin", "platform_admin"].includes(user?.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}
