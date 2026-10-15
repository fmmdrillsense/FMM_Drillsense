import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider } from '@/lib/AuthContext';
import { LiveDataProvider } from '@/lib/LiveDataContext';
import AppLayout from '@/components/layout/AppLayout';
import Dashboard from '@/pages/Dashboard';
import Wells from '@/pages/Wells';
import Alerts from '@/pages/Alerts';
import Analytics from '@/pages/Analytics';
import Optimization from '@/pages/Optimization';
import Settings from '@/pages/Settings';
import RealTimeMonitor from '@/pages/RealTimeMonitor';
import AIRiskCenter from '@/pages/AIRiskCenter';
import WellControl from '@/pages/WellControl';
import HistoricalAnalytics from '@/pages/HistoricalAnalytics';
import AIAssistant from '@/pages/AIAssistant';
import PlatformGuide from '@/pages/PlatformGuide';
import { Navigate } from 'react-router-dom';

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <LiveDataProvider>
          <Router>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/wells" element={<Wells />} />
                <Route path="/monitor" element={<RealTimeMonitor />} />
                <Route path="/alerts" element={<Alerts />} />
                <Route path="/risk" element={<AIRiskCenter />} />
                <Route path="/well-control" element={<WellControl />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/optimization" element={<Optimization />} />
                <Route path="/historical" element={<HistoricalAnalytics />} />
                <Route path="/copilot" element={<AIAssistant />} />
                <Route path="/guide" element={<PlatformGuide />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
              <Route path="/login" element={<Navigate to="/" replace />} />
              <Route path="/register" element={<Navigate to="/" replace />} />
              <Route path="/forgot-password" element={<Navigate to="/" replace />} />
              <Route path="/reset-password" element={<Navigate to="/" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Router>
        </LiveDataProvider>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App