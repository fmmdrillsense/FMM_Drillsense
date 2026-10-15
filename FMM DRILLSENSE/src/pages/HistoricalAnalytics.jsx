const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useQuery } from "@tanstack/react-query";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, LineChart, Line, Legend, ZAxis
} from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { Clock, TrendingDown, AlertTriangle, Activity } from "lucide-react";
import KpiCard from "@/components/dashboard/KpiCard";
import NoConnectionGate from "@/components/NoConnectionGate";

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg p-2.5 shadow-xl text-xs">
      <p className="text-muted-foreground mb-1">{label}</p>
      {payload.map((e, i) => (
        <div key={i} className="flex gap-2">
          <div className="w-2 h-2 rounded-full mt-0.5" style={{ backgroundColor: e.color }} />
          <span className="text-muted-foreground">{e.name}:</span>
          <span className="font-mono font-semibold text-foreground">{typeof e.value === "number" ? e.value.toFixed(1) : e.value}</span>
        </div>
      ))}
    </div>
  );
};

// Mock historical datasets
const nptData = [
  { well: "WELL-NS-A1", drilling: 72, tripping: 18, waiting: 12, npt: 8, total: 110 },
  { well: "WELL-GOM-B7", drilling: 85, tripping: 22, waiting: 18, npt: 15, total: 140 },
  { well: "WELL-PB-C3", drilling: 45, tripping: 12, waiting: 6, npt: 3, total: 66 },
  { well: "WELL-BAR-D2", drilling: 60, tripping: 20, waiting: 8, npt: 10, total: 98 },
  { well: "WELL-AB-E5", drilling: 38, tripping: 10, waiting: 5, npt: 2, total: 55 },
  { well: "WELL-BZ-F1", drilling: 120, tripping: 35, waiting: 25, npt: 20, total: 200 },
];

const ropTrendData = Array.from({ length: 30 }, (_, i) => ({
  day: `D${i + 1}`,
  actual: 40 + Math.random() * 30 + Math.sin(i / 5) * 8,
  plan: 55 + Math.sin(i / 8) * 5,
  offset: 48 + Math.random() * 20,
}));

const eventHistoryData = [
  { month: "Jan", kicks: 2, losses: 1, stuckPipe: 0, wellControl: 1, npt_hrs: 24 },
  { month: "Feb", kicks: 1, losses: 2, stuckPipe: 1, wellControl: 0, npt_hrs: 18 },
  { month: "Mar", kicks: 3, losses: 0, stuckPipe: 2, wellControl: 1, npt_hrs: 35 },
  { month: "Apr", kicks: 0, losses: 1, stuckPipe: 0, wellControl: 0, npt_hrs: 8 },
  { month: "May", kicks: 1, losses: 1, stuckPipe: 1, wellControl: 0, npt_hrs: 22 },
];

const ropVsWobData = Array.from({ length: 40 }, () => ({
  wob: 15 + Math.random() * 35,
  rop: 20 + Math.random() * 80,
  z: Math.random() * 10 + 3,
}));

export default function HistoricalAnalytics() {
  const [selectedWell, setSelectedWell] = useState("all");

  const { data: wells = [] } = useQuery({
    queryKey: ["wells"],
    queryFn: () => db.entities.Well.list("-created_date", 50),
    initialData: [],
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ["all-alerts-hist"],
    queryFn: () => db.entities.Alert.list("-created_date", 500),
    initialData: [],
  });

  const totalNPT = nptData.reduce((s, w) => s + w.npt, 0);
  const avgROP = ropTrendData.reduce((s, d) => s + d.actual, 0) / ropTrendData.length;

  return (
    <NoConnectionGate>
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Historical Analytics</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Offset well analysis, NPT tracking & performance benchmarking</p>
        </div>
        <Select value={selectedWell} onValueChange={setSelectedWell}>
          <SelectTrigger className="w-52 bg-secondary/50 text-sm">
            <SelectValue placeholder="All wells" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Wells</SelectItem>
            {wells.map(w => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard title="Total NPT Hours" value={totalNPT} unit="hrs" icon={Clock} variant="warning" trendLabel="Across all wells" trend={-1} />
        <KpiCard title="Avg ROP" value={avgROP.toFixed(1)} unit="ft/hr" icon={Activity} variant="success" trendLabel="+12% vs offset" trend={1} />
        <KpiCard title="Total Incidents" value={alerts.length} icon={AlertTriangle} variant="default" trendLabel={`${alerts.filter(a => a.severity === "critical").length} critical`} trend={0} />
        <KpiCard title="NPT Reduction" value="18%" icon={TrendingDown} variant="primary" trendLabel="vs last quarter" trend={1} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* NPT per well */}
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">Time Breakdown by Well (hours)</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={nptData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222,30%,14%)" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: "hsl(215,20%,55%)" }} tickLine={false} axisLine={false} />
              <YAxis dataKey="well" type="category" tick={{ fontSize: 9, fill: "hsl(215,20%,55%)" }} tickLine={false} axisLine={false} width={90} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar dataKey="drilling" name="Drilling" stackId="a" fill="hsl(210,100%,56%)" />
              <Bar dataKey="tripping" name="Tripping" stackId="a" fill="hsl(160,84%,44%)" />
              <Bar dataKey="waiting" name="WOW" stackId="a" fill="hsl(215,20%,45%)" />
              <Bar dataKey="npt" name="NPT" stackId="a" fill="hsl(0,84%,60%)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* ROP trend vs plan */}
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">ROP: Actual vs Plan vs Offset</h2>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={ropTrendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222,30%,14%)" />
              <XAxis dataKey="day" tick={{ fontSize: 9, fill: "hsl(215,20%,55%)" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 9, fill: "hsl(215,20%,55%)" }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Line type="monotone" dataKey="actual" stroke="hsl(210,100%,56%)" strokeWidth={2} dot={false} name="Actual ROP" />
              <Line type="monotone" dataKey="plan" stroke="hsl(160,84%,44%)" strokeWidth={1.5} strokeDasharray="5 3" dot={false} name="Plan" />
              <Line type="monotone" dataKey="offset" stroke="hsl(215,20%,55%)" strokeWidth={1} strokeDasharray="2 4" dot={false} name="Offset" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Incident history */}
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">Incident History (Monthly)</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={eventHistoryData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222,30%,14%)" />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: "hsl(215,20%,55%)" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "hsl(215,20%,55%)" }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar dataKey="kicks" name="Kicks" fill="hsl(0,84%,60%)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="losses" name="Losses" fill="hsl(38,92%,55%)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="stuckPipe" name="Stuck Pipe" fill="hsl(280,65%,60%)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="wellControl" name="Well Control" fill="hsl(210,100%,56%)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* WOB vs ROP scatter */}
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-4">WOB vs ROP Correlation</h2>
          <ResponsiveContainer width="100%" height={240}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222,30%,14%)" />
              <XAxis dataKey="wob" name="WOB" unit=" klbs" tick={{ fontSize: 10, fill: "hsl(215,20%,55%)" }} tickLine={false} axisLine={false} />
              <YAxis dataKey="rop" name="ROP" unit=" ft/hr" tick={{ fontSize: 10, fill: "hsl(215,20%,55%)" }} tickLine={false} axisLine={false} />
              <ZAxis dataKey="z" range={[30, 150]} />
              <Tooltip cursor={{ strokeDasharray: "3 3" }} content={<ChartTooltip />} />
              <Scatter data={ropVsWobData} fill="hsl(210,100%,56%)" fillOpacity={0.7} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* NPT breakdown table */}
      <div className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-foreground mb-4">NPT Classification Summary</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left text-xs text-muted-foreground pb-2 font-medium">Well</th>
                <th className="text-right text-xs text-muted-foreground pb-2 font-medium">Drilling</th>
                <th className="text-right text-xs text-muted-foreground pb-2 font-medium">Tripping</th>
                <th className="text-right text-xs text-muted-foreground pb-2 font-medium">WOW</th>
                <th className="text-right text-xs text-muted-foreground pb-2 font-medium">NPT</th>
                <th className="text-right text-xs text-muted-foreground pb-2 font-medium">Total</th>
                <th className="text-right text-xs text-muted-foreground pb-2 font-medium">NPT%</th>
              </tr>
            </thead>
            <tbody>
              {nptData.map((row, i) => (
                <tr key={i} className="border-b border-border/40 hover:bg-muted/20 transition-colors">
                  <td className="py-2.5 text-foreground font-mono text-xs">{row.well}</td>
                  <td className="text-right py-2.5 font-mono text-xs text-muted-foreground">{row.drilling}h</td>
                  <td className="text-right py-2.5 font-mono text-xs text-muted-foreground">{row.tripping}h</td>
                  <td className="text-right py-2.5 font-mono text-xs text-muted-foreground">{row.waiting}h</td>
                  <td className="text-right py-2.5 font-mono text-xs text-critical font-semibold">{row.npt}h</td>
                  <td className="text-right py-2.5 font-mono text-xs text-foreground">{row.total}h</td>
                  <td className="text-right py-2.5 font-mono text-xs">
                    <span className={row.npt / row.total > 0.1 ? "text-warning" : "text-success"}>
                      {((row.npt / row.total) * 100).toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    </NoConnectionGate>
  );
}