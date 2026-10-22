import { Link, Outlet } from "react-router-dom";
import { LayoutDashboard, LogOut, ShieldCheck } from "lucide-react";
import { BrandGlyph } from "@/components/home/BrandMark";
import { useAuth } from "@/lib/AuthContext";

/** Admin-only shell: no company navigation, no company data, just the FMM DrillSense owner controls. */
export default function AdminLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="app-shell min-h-screen text-foreground">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[linear-gradient(90deg,#061a2e_0%,#08263f_60%,#0a3252_100%)] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <BrandGlyph className="h-8 w-8 flex-shrink-0 text-white" />
          <div className="leading-none">
            <p className="font-mono text-[10px] tracking-[0.3em] text-white/50">FMM DRILLSENSE</p>
            <p className="mt-1 text-[17px] font-semibold tracking-tight">Admin Platform</p>
          </div>
          <span className="ml-3 hidden items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium sm:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5 text-sea-glow" aria-hidden="true" /> Administrator only
          </span>
          <div className="ml-auto flex items-center gap-3">
            <Link to="/" className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm text-white/85 hover:bg-white/10 hover:text-white">
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" /> Company workspace
            </Link>
            <span className="hidden truncate text-sm text-white/70 md:inline">{user?.email}</span>
            <button type="button" onClick={() => logout(true)} className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm text-white/75 hover:bg-white/10 hover:text-white">
              <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
            </button>
          </div>
        </div>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
