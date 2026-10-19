import db from "@/lib/db";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { BrainCircuit, Activity, Target, Shield } from "lucide-react";
import KpiCard from "@/components/dashboard/KpiCard";
import PageHeader from "@/components/layout/PageHeader";
import { AXIS_STROKE, AXIS_TICK, CHART_COLORS, GRID_STROKE, TOOLTIP_STYLE } from "@/lib/chartTheme";

const DAYS = 14;
const STATUS_LABELS = { active: "Active", acknowledged: "Acknowledged", investigating: "Investigating", resolved: "Resolved", false_alarm: "False alarm" };

const dayKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function Panel({ title, description, children, className = "" }) {
  return (
    <section className={`rounded-lg border border-border bg-card ${className}`}>
      <header className="border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export default function Analytics() {
  const { data: alerts = [], isLoading, isError, error } = useQuery({
    queryKey: ["all-alerts"],
    queryFn: () => db.entities.Alert.list("-created_date", 200),
  });

  const stats = useMemo(() => {
    const scored = alerts.filter((a) => a.ai_confidence != null && a.ai_confidence !== "" && Number(a.ai_confidence) > 0);
    const avgConfidence = scored.length ? scored.reduce((sum, a) => sum + Number(a.ai_confidence), 0) / scored.length : null;
    const falseAlarms = alerts.filter((a) => a.status === "false_alarm").length;
    const resolved = alerts.filter((a) => a.status === "resolved").length;
    const reviewed = falseAlarms + resolved;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Array.from({ length: DAYS }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (DAYS - 1 - index));
      return { key: dayKey(date), label: date.toLocaleDateString([], { month: "short", day: "numeric" }), recorded: 0, false_alarm: 0 };
    });
    const byDay = new Map(days.map((d) => [d.key, d]));
    for (const alert of alerts) {
      if (!alert.created_date) continue;
      const bucket = byDay.get(dayKey(new Date(alert.created_date)));
      if (!bucket) continue;
      bucket.recorded += 1;
      if (alert.status === "false_alarm") bucket.false_alarm += 1;
    }

    const typeCounts = new Map();
    for (const alert of alerts) {
      const type = alert.type ? alert.type.replace(/_/g, " ") : "Unspecified";
      typeCounts.set(type, (typeCounts.get(type) || 0) + 1);
    }
    const types = [...typeCounts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);

    const statusCounts = Object.keys(STATUS_LABELS).map((status) => ({ status, label: STATUS_LABELS[status], count: alerts.filter((a) => a.status === status).length }));

    return { scored: scored.length, avgConfidence, falseAlarms, resolved, reviewed, days, types, statusCounts };
  }, [alerts]);

  const total = alerts.length;
  const pct = (part, whole) => (whole ? `${((part / whole) * 100).toFixed(0)}%` : null);

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6">
      <PageHeader
        title="Analytics"
        description={`Calculated from the most recent ${total || ""} alert records in your organization (up to 200). No simulated or sample values are shown.`}
      />

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center text-sm text-muted-foreground">Loading alert records…</div>
      ) : isError ? (
        <div role="alert" className="rounded-lg border border-critical/30 bg-critical/5 py-16 text-center text-sm text-critical">Alert records could not be loaded: {error?.message || "unknown error"}</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard title="Alerts analysed" value={total} icon={BrainCircuit} meta="Most recent records, all statuses" />
            <KpiCard title="Model-scored alerts" value={stats.scored} icon={Activity} meta={pct(stats.scored, total) ? `${pct(stats.scored, total)} carry a model confidence` : "No records"} />
            <KpiCard title="Avg model confidence" value={stats.avgConfidence == null ? null : stats.avgConfidence.toFixed(0)} unit="%" icon={Target} meta="Model self-estimate, not validated accuracy" />
            <KpiCard
              title="False alarms"
              value={stats.falseAlarms}
              icon={Shield}
              variant={stats.reviewed && stats.falseAlarms / stats.reviewed > 0.3 ? "warning" : "default"}
              meta={stats.reviewed ? `${pct(stats.falseAlarms, stats.reviewed)} of ${stats.reviewed} reviewed alerts` : "No reviewed alerts yet"}
            />
          </div>

          {total === 0 ? (
            <div className="rounded-lg border border-border bg-card py-16 text-center">
              <p className="text-sm font-medium text-foreground">No alert records yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Charts populate once alerts are recorded from live monitoring.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <Panel title={`Alerts recorded per day · last ${DAYS} days`} description="Count of alerts by creation date; false alarms as marked by engineers.">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={stats.days} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={AXIS_TICK} stroke={AXIS_STROKE} interval="preserveStartEnd" minTickGap={16} />
                    <YAxis allowDecimals={false} tick={AXIS_TICK} stroke={AXIS_STROKE} width={36} label={{ value: "Alerts", angle: -90, position: "insideLeft", style: { fill: "#4B5563", fontSize: 12 } }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#F3F4F6" }} />
                    <Legend verticalAlign="top" height={28} wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="recorded" name="Recorded" fill={CHART_COLORS.charcoal} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="false_alarm" name="Marked false alarm" fill={CHART_COLORS.amber} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </Panel>

              <Panel title="Alert types" description="Distribution by alert type field.">
                <ResponsiveContainer width="100%" height={Math.max(200, stats.types.length * 36)}>
                  <BarChart data={stats.types} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}>
                    <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={AXIS_TICK} stroke={AXIS_STROKE} />
                    <YAxis type="category" dataKey="name" tick={AXIS_TICK} stroke={AXIS_STROKE} width={140} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#F3F4F6" }} formatter={(value) => [`${value} alerts (${pct(value, total)})`, "Count"]} />
                    <Bar dataKey="count" name="Alerts" fill={CHART_COLORS.blue} radius={[0, 3, 3, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </Panel>

              <Panel className="xl:col-span-2" title="Engineer review outcomes" description="How recorded alerts have been handled. Model accuracy, precision and recall are not shown because they require labelled outcomes for every alert.">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th scope="col" className="py-2 pr-4 font-medium">Status</th>
                        <th scope="col" className="py-2 pr-4 text-right font-medium">Alerts</th>
                        <th scope="col" className="py-2 font-medium">Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {stats.statusCounts.map((row) => (
                        <tr key={row.status}>
                          <td className="py-2.5 pr-4 font-medium text-foreground">{row.label}</td>
                          <td className="py-2.5 pr-4 text-right font-mono">{row.count}</td>
                          <td className="py-2.5">
                            <div className="flex items-center gap-3">
                              <div className="h-1.5 w-40 overflow-hidden rounded-full bg-secondary">
                                <div className="h-full rounded-full bg-gray-700" style={{ width: total ? `${(row.count / total) * 100}%` : 0 }} />
                              </div>
                              <span className="text-xs text-muted-foreground">{pct(row.count, total) || "—"}</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>
          )}
        </>
      )}
    </div>
  );
}
