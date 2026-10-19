import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, CreditCard, Gauge, ShieldCheck, Users, RefreshCw, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/layout/PageHeader";

function Metric({ icon: Icon, label, value, detail }) {
  return <div className="rounded-xl border border-border bg-card p-5"><div className="flex items-center justify-between"><Icon className="h-5 w-5 text-primary" /><span className="text-2xl font-bold tracking-tight">{value}</span></div><p className="mt-3 text-sm font-semibold">{label}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>;
}

const money = (cents) => cents == null ? "Contact sales" : cents === 0 ? "Free" : `$${(cents / 100).toLocaleString()}/mo`;

export default function PlatformAdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState({ orgs: [], plans: [], subs: [], usage: [], audit: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true); setError(null);
    const [orgs, plans, subs, usage, audit] = await Promise.all([
      supabase.from("organizations").select("id,name,slug,billing_plan_code,billing_status,trial_ends_at,created_date").order("created_date", { ascending: false }).limit(100),
      supabase.from("billing_plans").select("code,name,monthly_price_cents,seat_limit,is_active").order("monthly_price_cents"),
      supabase.from("organization_subscriptions").select("organization_id,plan_code,status,current_period_end,updated_at").order("updated_at", { ascending: false }).limit(100),
      supabase.from("organization_usage").select("organization_id,metric,period_start,quantity").order("period_start", { ascending: false }).limit(500),
      supabase.from("platform_audit_events").select("id,action,target_type,target_id,created_at,organization_id").order("created_at", { ascending: false }).limit(8),
    ]);
    const failed = [orgs, plans, subs, usage, audit].find((r) => r.error);
    if (failed) setError(failed.error.message); else setData({ orgs: orgs.data || [], plans: plans.data || [], subs: subs.data || [], usage: usage.data || [], audit: audit.data || [] });
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const active = useMemo(() => data.orgs.filter((o) => ["active", "trial"].includes(o.billing_status)).length, [data.orgs]);
  const usageByMetric = useMemo(() => data.usage.reduce((acc, row) => { acc[row.metric] = (acc[row.metric] || 0) + Number(row.quantity || 0); return acc; }, {}), [data.usage]);
  const isAdmin = ["admin", "platform_admin"].includes(user?.role);

  if (!isAdmin) return <div className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-8 text-center"><ShieldCheck className="mx-auto h-10 w-10 text-warning" /><h1 className="mt-4 text-xl font-bold">Platform admin access required</h1><p className="mt-2 text-sm text-muted-foreground">This console is restricted to FMM DrillSense platform administrators.</p><Link className="mt-5 inline-flex text-sm text-primary hover:underline" to="/">Return to Command Center</Link></div>;

  return <div className="mx-auto w-full max-w-7xl space-y-6">
    <PageHeader title="Platform Admin Console" description="Commercial control plane for organizations, licensing, usage, and platform assurance." actions={<Button variant="outline" size="sm" onClick={load} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>} />
    {error && <div role="alert" className="rounded-lg border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical">Could not load admin data: {error}</div>}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Metric icon={Building2} label="Organizations" value={data.orgs.length} detail={`${active} active or trial`} />
      <Metric icon={CreditCard} label="Plans" value={data.plans.length} detail="Commercial catalog" />
      <Metric icon={Users} label="Subscriptions" value={data.subs.length} detail="Tracked billing states" />
      <Metric icon={Gauge} label="Usage events" value={data.usage.length} detail={`${usageByMetric.wells || 0} wells recorded`} />
    </div>
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <section className="rounded-xl border border-border bg-card"><div className="flex items-center justify-between border-b border-border px-5 py-4"><div><h2 className="font-semibold">Organizations</h2><p className="text-xs text-muted-foreground">Plan, lifecycle, and trial visibility.</p></div><Badge variant="outline">{data.orgs.length} total</Badge></div><div className="divide-y divide-border">{loading ? <p className="p-5 text-sm text-muted-foreground">Loading organizations...</p> : data.orgs.length === 0 ? <p className="p-5 text-sm text-muted-foreground">No organizations yet.</p> : data.orgs.slice(0, 12).map((org) => <div key={org.id} className="flex items-center justify-between gap-4 px-5 py-4"><div className="min-w-0"><p className="truncate text-sm font-semibold">{org.name}</p><p className="truncate text-xs text-muted-foreground">{org.slug || org.id}</p></div><div className="flex items-center gap-3"><Badge variant="outline">{org.billing_plan_code}</Badge><Badge className={org.billing_status === "active" ? "bg-success/15 text-success" : "bg-warning/15 text-warning"}>{org.billing_status}</Badge></div></div>)}</div></section>
      <section className="rounded-xl border border-border bg-card"><div className="border-b border-border px-5 py-4"><h2 className="font-semibold">Plan catalog</h2><p className="text-xs text-muted-foreground">Pricing is a hypothesis until customer interviews validate it.</p></div><div className="space-y-3 p-5">{data.plans.map((plan) => <div key={plan.code} className="flex items-center justify-between rounded-lg border border-border p-3"><div><p className="text-sm font-semibold">{plan.name}</p><p className="text-xs text-muted-foreground">{plan.seat_limit ? `${plan.seat_limit} seats` : "Unlimited seats"}</p></div><span className="text-sm font-semibold">{money(plan.monthly_price_cents)}</span></div>)}</div></section>
    </div>
    <section className="rounded-xl border border-border bg-card"><div className="flex items-center justify-between border-b border-border px-5 py-4"><div><h2 className="font-semibold">Audit trail</h2><p className="text-xs text-muted-foreground">Recent platform-level changes and billing events.</p></div><ArrowUpRight className="h-4 w-4 text-muted-foreground" /></div><div className="divide-y divide-border">{data.audit.length === 0 ? <p className="p-5 text-sm text-muted-foreground">No platform events recorded yet.</p> : data.audit.map((event) => <div key={event.id} className="flex items-center justify-between px-5 py-3 text-sm"><span><strong>{event.action}</strong> · {event.target_type}{event.target_id ? ` · ${event.target_id}` : ""}</span><span className="text-xs text-muted-foreground">{new Date(event.created_at).toLocaleString()}</span></div>)}</div></section>
  </div>;
}
