import { Navigate, Outlet } from "react-router-dom";
import { useIsPlatformAdmin } from "@/lib/platform";

const Checking = () => <div className="fixed inset-0 flex items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-800" /></div>;

/** Company workspace guard: the platform administrator never sees a company workspace and is sent to the admin site. */
export default function CompanyRoute() {
  const { data: isAdmin, isLoading } = useIsPlatformAdmin();
  if (isLoading) return <Checking />;
  return isAdmin ? <Navigate to="/admin" replace /> : <Outlet />;
}
