import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, Activity, Database } from "lucide-react";
import KpiCard from "@/components/dashboard/KpiCard";
import PageHeader from "@/components/layout/PageHeader";
import { AXIS_STROKE, AXIS_TICK, CHART_COLORS, GRID_STROKE, TOOLTIP_STYLE, formatNumber } from "@/lib/chartTheme";
import db from "@/lib/db";

function number(...values) { const value = values.find((v) => Number.isFinite(Number(v))); return value == null ? 0 : Number(value); }
function buildWellRows(records, wells) { const names = new Map(wells.map((w) => [w.id, w.name])); const grouped = new Map(); for (const row of records) { const id = row.well_id || "unknown"; const current = grouped.get(id) || { well: names.get(id) || row.well_name || "Unknown well", drilling: 0, npt: 0, total: 0, ropSum: 0, ropCount: 0 }; const rop = number(row.rop_ft_hr); if (rop) { current.ropSum += rop; current.ropCount++; } grouped.set(id, current); } return [...grouped.values()].map((r) => ({ ...r, avgRop: r.ropCount ? r.ropSum / r.ropCount : null })); }

function Panel({ title, description, children }) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export default function HistoricalAnalytics() {
  const [selectedWell, setSelectedWell] = useState("all");
  const { data: wells = [] } = useQuery({ queryKey: ["wells"], queryFn: () => db.entities.Well.list("-created_date", 100) });
  const { data: records = [], isLoading, isError, error } = useQuery({ queryKey: ["drilling-data-history"], queryFn: () => db.entities.DrillingData.list("-created_date", 5000) });
  const { data: alerts = [] } = useQuery({ queryKey: ["all-alerts-hist"], queryFn: () => db.entities.Alert.list("-created_date", 5000) });

  const rows = useMemo(() => buildWellRows(records, wells).filter((r) => selectedWell === "all" || r.well === wells.find((w) => w.id === selectedWell)?.name), [records, wells, selectedWell]);
  const avgRop = rows.filter((r) => r.avgRop != null);
  const avg = avgRop.length ? avgRop.reduce((s, r) => s + r.avgRop, 0) / avgRop.length : null;
  const trend = useMemo(
    () => records.filter((r) => selectedWell === "all" || r.well_id === selectedWell).slice().reverse().map((r, i) => ({ sample: i + 1, rop: number(r.rop_ft_hr) })).filter((r) => r.rop),
    [records, selectedWell]
  );
  const criticalCount = alerts.filter((a) => a.severity === "critical").length;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6">
      <PageHeader
        title="Historical Analysis"
        description="Calculated from drilling records persisted in your organization's database. Empty charts mean no stored source data is available; nothing is simulated."
        actions={
          <Select value={selectedWell} onValueChange={setSelectedWell}>
            <SelectTrigger className="w-56" aria-label="Filter by well"><SelectValue placeholder="All wells" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All wells</SelectItem>
              {wells.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground">Loading stored drilling records…</div>
      ) : isError ? (
        <div role="alert" className="rounded-lg border border-critical/30 bg-critical/5 py-16 text-center text-sm text-critical">Drilling records could not be loaded: {error?.message || "unknown error"}</div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <KpiCard title="Average ROP" value={avg == null ? null : formatNumber(avg, 1)} unit="ft/hr" icon={Activity} meta="Mean of per-well averages from stored records" />
            <KpiCard title="Recorded alerts" value={alerts.length} icon={AlertTriangle} meta={`${criticalCount} critical`} variant={criticalCount ? "critical" : "default"} />
            <KpiCard title="Drilling records" value={records.length} icon={Database} meta="Rows loaded (most recent 5,000)" />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Panel title="Average ROP by well" description="Unit: ft/hr, from the rop_ft_hr column. Zero or missing values are excluded.">
              {rows.some((r) => r.avgRop != null) ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={rows} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="well" tick={AXIS_TICK} stroke={AXIS_STROKE} interval={0} />
                    <YAxis tick={AXIS_TICK} stroke={AXIS_STROKE} width={48} label={{ value: "ft/hr", angle: -90, position: "insideLeft", style: { fill: "#4B5563", fontSize: 12 } }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#F3F4F6" }} formatter={(value) => [`${formatNumber(value, 1) ?? "Unavailable"} ft/hr`, "Average ROP"]} />
                    <Bar dataKey="avgRop" name="Average ROP (ft/hr)" fill={CHART_COLORS.blue} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="py-16 text-center text-sm text-muted-foreground">No stored ROP values for this selection.</p>
              )}
            </Panel>

            <Panel title="Recorded ROP sequence" description="Stored samples in chronological order (oldest first). Unit: ft/hr.">
              {trend.length > 1 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={trend} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="sample" tick={AXIS_TICK} stroke={AXIS_STROKE} minTickGap={32} label={{ value: "Sample #", position: "insideBottomRight", offset: -2, style: { fill: "#4B5563", fontSize: 12 } }} />
                    <YAxis tick={AXIS_TICK} stroke={AXIS_STROKE} width={48} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={(value) => `Sample ${value}`} formatter={(value) => [`${formatNumber(value, 1)} ft/hr`, "ROP"]} />
                    <Line type="monotone" dataKey="rop" name="ROP" stroke={CHART_COLORS.charcoal} strokeWidth={1.5} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="py-16 text-center text-sm text-muted-foreground">At least two stored ROP samples are needed to draw a trend.</p>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
