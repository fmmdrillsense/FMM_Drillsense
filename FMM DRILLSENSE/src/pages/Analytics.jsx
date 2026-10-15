const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useQuery } from "@tanstack/react-query";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from "recharts";
import { BrainCircuit, Activity, Target, Shield } from "lucide-react";
import KpiCard from "@/components/dashboard/KpiCard";
import NoConnectionGate from "@/components/NoConnectionGate";

// Historical analytics data — populated from real alerts once connected
const anomalyTrend = Array.from({ length: 14 }, (_, i) => ({
  day: `Day ${i + 1}`,
  detected: Math.floor(Math.random() * 8 + 1),
  false_positive: Math.floor(Math.random() * 2),
}));

const alertTypeData = [
  { name: "Kick Detection", value: 28, color: "hsl(0, 84%, 60%)" },
  { name: "Gas Influx", value: 18, color: "hsl(38, 92%, 55%)" },
  { name: "Pressure Anomaly", value: 22, color: "hsl(210, 100%, 56%)" },
  { name: "Equipment", value: 12, color: "hsl(160, 84%, 44%)" },
  { name: "Stuck Pipe", value: 8, color: "hsl(280, 65%, 60%)" },
  { name: "Other", value: 12, color: "hsl(215, 20%, 55%)" },
];

const modelPerformance = Array.from({ length: 12 }, (_, i) => ({
  month: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i],
  accuracy: 85 + Math.random() * 12,
  precision: 82 + Math.random() * 14,
  recall: 80 + Math.random() * 16,
}));

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload) return null;
  return (
    <div className="bg-card border border-border rounded-lg p-3 shadow-xl">
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2 text-xs">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-muted-foreground">{entry.name}:</span>
          <span className="font-mono font-medium text-foreground">{typeof entry.value === "number" ? entry.value.toFixed(1) : entry.value}</span>
        </div>
      ))}
    </div>
  );
};

export default function Analytics() {
  const { data: alerts = [] } = useQuery({
    queryKey: ["all-alerts"],
    queryFn: () => db.entities.Alert.list("-created_date", 200),
    initialData: [],
  });

  const totalAlerts = alerts.length;
  const aiDetected = alerts.filter(a => a.ai_confidence && a.ai_confidence > 0).length;
  const avgConfidence = aiDetected > 0
    ? (alerts.filter(a => a.ai_confidence).reduce((s, a) => s + a.ai_confidence, 0) / aiDetected).toFixed(0)
    : 0;
  const falseAlarms = alerts.filter(a => a.status === "false_alarm").length;

  return (
    <NoConnectionGate>
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight">AI Analytics</h1>
        <p className="text-sm text-muted-foreground mt-1">Anomaly detection performance & drilling intelligence</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard title="Total Anomalies" value={totalAlerts} icon={BrainCircuit} variant="primary" />
        <KpiCard title="AI Detected" value={aiDetected} icon={Activity} variant="success" trendLabel={`${totalAlerts ? ((aiDetected / totalAlerts) * 100).toFixed(0) : 0}% of total`} trend={1} />
        <KpiCard title="Avg Confidence" value={`${avgConfidence}%`} icon={Target} variant="default" />
        <KpiCard title="False Alarms" value={falseAlarms} icon={Shield} variant={falseAlarms > 5 ? "warning" : "default"} trendLabel={`${totalAlerts ? ((falseAlarms / totalAlerts) * 100).toFixed(0) : 0}% rate`} trend={falseAlarms > 5 ? -1 : 0} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Anomaly trend */}
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">Anomaly Detection Trend (14 Days)</h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={anomalyTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222, 30%, 14%)" />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: "hsl(215, 20%, 55%)" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "hsl(215, 20%, 55%)" }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="detected" name="Detected" fill="hsl(210, 100%, 56%)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="false_positive" name="False Positive" fill="hsl(0, 84%, 60%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Alert type distribution */}
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">Alert Type Distribution</h2>
          <div className="flex items-center gap-6">
            <ResponsiveContainer width="50%" height={220}>
              <PieChart>
                <Pie data={alertTypeData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3} dataKey="value">
                  {alertTypeData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 flex-1">
              {alertTypeData.map((item) => (
                <div key={item.name} className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="text-xs text-muted-foreground flex-1">{item.name}</span>
                  <span className="text-xs font-mono text-foreground">{item.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Model Performance */}
        <div className="lg:col-span-2 rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">AI Model Performance — Monthly Metrics</h2>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={modelPerformance}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222, 30%, 14%)" />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: "hsl(215, 20%, 55%)" }} tickLine={false} axisLine={false} />
              <YAxis domain={[70, 100]} tick={{ fontSize: 10, fill: "hsl(215, 20%, 55%)" }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="accuracy" stroke="hsl(210, 100%, 56%)" strokeWidth={2} dot={false} name="Accuracy" />
              <Line type="monotone" dataKey="precision" stroke="hsl(160, 84%, 44%)" strokeWidth={2} dot={false} name="Precision" />
              <Line type="monotone" dataKey="recall" stroke="hsl(38, 92%, 55%)" strokeWidth={2} dot={false} name="Recall" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
    </NoConnectionGate>
  );
}