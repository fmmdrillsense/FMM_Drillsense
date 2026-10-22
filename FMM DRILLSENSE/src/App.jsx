import { Toaster } from "@/components/ui/toaster";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClientInstance } from "@/lib/query-client";
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "@/lib/AuthContext";
import { LiveDataProvider } from "@/lib/LiveDataContext";
import AppLayout from "@/components/layout/AppLayout";
import AdminLayout from "@/components/layout/AdminLayout";
import ProtectedRoute from "@/components/ProtectedRoute";
import PlatformAdminRoute from "@/components/PlatformAdminRoute";
import CompanyRoute from "@/components/CompanyRoute";
import FeatureGate from "@/components/FeatureGate";
import Dashboard from "@/pages/Dashboard"; import Wells from "@/pages/Wells"; import Alerts from "@/pages/Alerts"; import Analytics from "@/pages/Analytics"; import Optimization from "@/pages/Optimization"; import Settings from "@/pages/Settings"; import RealTimeMonitor from "@/pages/RealTimeMonitor"; import AIRiskCenter from "@/pages/AIRiskCenter"; import WellControl from "@/pages/WellControl"; import HistoricalAnalytics from "@/pages/HistoricalAnalytics"; import AIAssistant from "@/pages/AIAssistant"; import PlatformGuide from "@/pages/PlatformGuide"; import DecisionSimulator from "@/pages/DecisionSimulator"; import OrganizationWorkspace from "@/pages/OrganizationWorkspace"; import Toolkit from "@/pages/Toolkit";
import Login from "@/pages/Login"; import Register from "@/pages/Register"; import ForgotPassword from "@/pages/ForgotPassword"; import ResetPassword from "@/pages/ResetPassword";
import Home from "@/pages/Home"; import Pricing from "@/pages/Pricing"; import Legal from "@/pages/Legal";
import Team from "@/pages/Team"; import Billing from "@/pages/Billing"; import Calculators from "@/pages/Calculators"; import AccessLog from "@/pages/AccessLog"; import AdminConsole from "@/pages/admin/AdminConsole";

// Signed-out visitors: "/" shows the public homepage, every other protected URL redirects to /login.
function PublicEntry() { const { pathname } = useLocation(); return pathname === "/" ? <Home /> : <Navigate to="/login" replace />; }

// Two separate signed-in sites:
//  - /admin: the FMM DrillSense admin platform (platform administrator only, own layout, no company navigation)
//  - everything else: a company workspace (company accounts and their staff; the administrator can use it too, without plan limits)
function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <LiveDataProvider>
          <Router>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/legal/:doc" element={<Legal />} />
              <Route element={<ProtectedRoute unauthenticatedElement={<PublicEntry />} />}>
                <Route element={<PlatformAdminRoute />}>
                  <Route element={<AdminLayout />}>
                    <Route path="/admin" element={<AdminConsole />} />
                  </Route>
                </Route>
                <Route element={<CompanyRoute />}>
                  <Route element={<AppLayout />}>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/wells" element={<Wells />} />
                    <Route path="/monitor" element={<RealTimeMonitor />} />
                    <Route path="/alerts" element={<Alerts />} />
                    <Route path="/risk" element={<AIRiskCenter />} />
                    <Route path="/well-control" element={<WellControl />} />
                    <Route path="/analytics" element={<Analytics />} />
                    <Route path="/optimization" element={<Optimization />} />
                    <Route path="/historical" element={<FeatureGate feature="historical" title="Historical Analysis"><HistoricalAnalytics /></FeatureGate>} />
                    <Route path="/simulator" element={<FeatureGate feature="simulator" title="Decision Simulator"><DecisionSimulator /></FeatureGate>} />
                    <Route path="/calculators" element={<Calculators />} />
                    <Route path="/toolkit" element={<Toolkit />} />
                    <Route path="/copilot" element={<FeatureGate feature="ai_assistant" title="AI Copilot"><AIAssistant /></FeatureGate>} />
                    <Route path="/guide" element={<PlatformGuide />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="/organization" element={<OrganizationWorkspace />} />
                    <Route path="/team" element={<Team />} />
                    <Route path="/billing" element={<Billing />} />
                    <Route path="/access-log" element={<AccessLog />} />
                  </Route>
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Router>
        </LiveDataProvider>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  );
}
export default App;
