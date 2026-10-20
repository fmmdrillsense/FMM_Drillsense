import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Building2, CircleDollarSign, Drill, Inbox, Timer, Users, TrendingUp, BadgeCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import KpiCard from "@/components/dashboard/KpiCard";
import { SEA, TOOLTIP_STYLE } from "@/lib/chartTheme";
import { money } from "@/lib/platform";
import { PLAN_BY_CODE } from "@/lib/plans";

export default function OverviewTab() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-stats"],
    refetchInterval: 60000,
    queryFn: async () => {
      const { data: stats, error: err } = await supabase.rpc("admin_platform_stats");
      if (err) throw err;
      return stats;
    },
  });

  if (isLoading) return <p className="py-10 text-center text-sm text-muted-foreground">Loading platform metrics…</p>;
  if (error) return <div role="alert" className="rounded-md border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical">{error.message}</div>;

  const mrr = data?.mrr_cents ?? 0;
  const byPlan = Object.entries(data?.by_plan || {});
  const signups = (data?.signups_30d || []).map((d) => ({ day: String(d.day).slice(5), count: d.count }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard title="Monthly recurring revenue" value={money(mrr)} icon={CircleDollarSign} meta="Active paying organizations" />
        <KpiCard title="Annualized revenue" value={money(mrr * 12)} icon={TrendingUp} meta="MRR × 12" />
        <KpiCard title="Paying customers" value={data?.paying ?? 0} icon={BadgeCheck} meta="Active, non-pilot plans" />
        <KpiCard title="Active trials" value={data?.trialing ?? 0} icon={Timer} meta="Candidates to convert" />
        <KpiCard title="Organizations" value={data?.organizations ?? 0} icon={Building2} />
        <KpiCard title="Users" value={data?.users ?? 0} icon={Users} />
        <KpiCard title="Wells under management" value={data?.wells ?? 0} icon={Drill} />
        <KpiCard title="New sales leads" value={data?.new_leads ?? 0} icon={Inbox} variant={data?.new_leads ? "warning" : "default"} meta="Awaiting follow-up" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="panel lg:col-span-2">
          <header className="panel-header"><h2 className="panel-title">New users, last 30 days</h2></header>
          <div className="panel-body h-64">
            {signups.length === 0 ? (
              <p className="empty-state">No sign-ups in the last 30 days.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={signups}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" tickLine={false} />
                  <YAxis allowDecimals={false} tickLine={false} width={28} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="count" name="Sign-ups" fill={SEA.blue} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="panel">
          <header className="panel-header"><h2 className="panel-title">Customers by plan</h2></header>
          <ul className="divide-y divide-border">
            {byPlan.length === 0 && <li className="empty-state">No organizations yet.</li>}
            {byPlan.map(([code, count]) => (
              <li key={code} className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="font-medium">{PLAN_BY_CODE[code]?.name || code}</span>
                <span className="font-mono">{count}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
