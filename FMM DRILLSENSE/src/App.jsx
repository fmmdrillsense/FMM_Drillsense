import { Toaster } from "@/components/ui/toaster";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClientInstance } from "@/lib/query-client";
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "@/lib/AuthContext";
import { LiveDataProvider } from "@/lib/LiveDataContext";
import AppLayout from "@/components/layout/AppLayout";
import ProtectedRoute from "@/components/ProtectedRoute";
import Dashboard from "@/pages/Dashboard"; import Wells from "@/pages/Wells"; import Alerts from "@/pages/Alerts"; import Analytics from "@/pages/Analytics"; import Optimization from "@/pages/Optimization"; import Settings from "@/pages/Settings"; import RealTimeMonitor from "@/pages/RealTimeMonitor"; import AIRiskCenter from "@/pages/AIRiskCenter"; import WellControl from "@/pages/WellControl"; import HistoricalAnalytics from "@/pages/HistoricalAnalytics"; import AIAssistant from "@/pages/AIAssistant"; import PlatformGuide from "@/pages/PlatformGuide"; import DecisionSimulator from "@/pages/DecisionSimulator"; import PlatformAdminDashboard from "@/pages/PlatformAdminDashboard"; import OrganizationWorkspace from "@/pages/OrganizationWorkspace";
import Login from "@/pages/Login"; import Register from "@/pages/Register"; import ForgotPassword from "@/pages/ForgotPassword"; import ResetPassword from "@/pages/ResetPassword";
import Home from "@/pages/Home"; import Pricing from "@/pages/Pricing";

function PublicEntry() { const { pathname } = useLocation(); return pathname === "/" ? <Home /> : <Navigate to="/login" replace />; }

function App() { return <AuthProvider><QueryClientProvider client={queryClientInstance}><LiveDataProvider><Router><Routes><Route path="/login" element={<Login />} /><Route path="/register" element={<Register />} /><Route path="/forgot-password" element={<ForgotPassword />} /><Route path="/reset-password" element={<ResetPassword />} /><Route path="/pricing" element={<Pricing />} /><Route element={<ProtectedRoute unauthenticatedElement={<PublicEntry />} />}><Route element={<AppLayout />}><Route path="/" element={<Dashboard />} /><Route path="/wells" element={<Wells />} /><Route path="/monitor" element={<RealTimeMonitor />} /><Route path="/alerts" element={<Alerts />} /><Route path="/risk" element={<AIRiskCenter />} /><Route path="/well-control" element={<WellControl />} /><Route path="/analytics" element={<Analytics />} /><Route path="/optimization" element={<Optimization />} /><Route path="/historical" element={<HistoricalAnalytics />} /><Route path="/simulator" element={<DecisionSimulator />} /><Route path="/copilot" element={<AIAssistant />} /><Route path="/guide" element={<PlatformGuide />} /><Route path="/settings" element={<Settings />} /><Route path="/organization" element={<OrganizationWorkspace />} /><Route path="/admin" element={<PlatformAdminDashboard />} /></Route></Route><Route path="*" element={<Navigate to="/" replace />} /></Routes></Router></LiveDataProvider><Toaster /></QueryClientProvider></AuthProvider>; }
export default App;
