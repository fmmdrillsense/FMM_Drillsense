import { useEffect, useState } from "react";
import { Building2, CreditCard, KeyRound, Users, RefreshCw, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/layout/PageHeader";

const money = (cents) => cents === 0 ? "Free" : cents == null ? "Contact sales" : `$${(cents / 100).toLocaleString()}/month`;

export default function OrganizationWorkspace() {
  const { user } = useAuth();
  const [state, setState] = useState({ orgs: [], members: [], plans: [], sub: null, usage: [], entitlements: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const load = async () => {
    setLoading(true); setError(null);
    const memberships = await supabase.from("organization_members").select("organization_id,role,created_date").eq("user_id", user.id);
    if (memberships.error) { setError(memberships.error.message); setLoading(false); return; }
    const ids = (memberships.data || []).map((m) => m.organization_id);
    if (!ids.length) { setState({ orgs: [], members: [], plans: [], sub: null, usage: [], entitlements: [] }); setLoading(false); return; }
    const [orgs, members, plans, subs, usage, entitlements] = await Promise.all([
      supabase.from("organizations").select("id,name,slug,billing_plan_code,billing_status,billing_email,trial_ends_at").in("id", ids),
      supabase.from("organization_members").select("organization_id,user_id,role,created_date").in("organization_id", ids).limit(100),
      supabase.from("billing_plans").select("code,name,description,monthly_price_cents,seat_limit,limits,features").eq("is_active", true),
      supabase.from("organization_subscriptions").select("organization_id,plan_code,status,current_period_end,cancel_at_period_end").in("organization_id", ids),
      supabase.from("organization_usage").select("organization_id,metric,period_start,quantity").in("organization_id", ids).order("period_start", { ascending: false }).limit(200),
      supabase.from("license_entitlements").select("organization_id,entitlement_code,status,quantity,expires_at").in("organization_id", ids),
    ]);
    const failed = [orgs, members, plans, subs, usage, entitlements].find((r) => r.error);
    if (failed) setError(failed.error.message); else setState({ orgs: orgs.data || [], members: members.data || [], plans: plans.data || [], sub: subs.data?.[0] || null, usage: usage.data || [], entitlements: entitlements.data || [] });
    setLoading(false);
  };
  useEffect(() => { if (user?.id) load(); }, [user?.id]);
  const org = state.orgs[0];
  const plan = state.plans.find((p) => p.code === (state.sub?.plan_code || org?.billing_plan_code));
  const memberRole = state.members.find((m) => m.user_id === user?.id)?.role || "member";
  const canManage = ["owner", "admin"].includes(memberRole) || ["admin", "platform_admin"].includes(user?.role);
  const usage = state.usage.reduce((a, row) => { a[row.metric] = (a[row.metric] || 0) + Number(row.quantity || 0); return a; }, {});
  if (loading) return <div className="p-8 text-sm text-muted-foreground">Loading organization workspace…</div>;
  if (error) return <div role="alert" className="rounded-xl border border-critical/30 bg-critical/5 p-5 text-sm text-critical">Could not load organization workspace: {error}</div>;
  if (!org) return <div className="rounded-xl border border-border bg-card p-8 text-center"><Building2 className="mx-auto h-10 w-10 text-muted-foreground" /><h1 className="mt-4 text-xl font-semibold">No organization assigned</h1><p className="mt-2 text-sm text-muted-foreground">Ask a platform administrator to add your account to an organization.</p></div>;
  return <div className="mx-auto w-full max-w-7xl space-y-6">
    <PageHeader title={org.name} description="Your organization workspace, plan, access, and operational usage." actions={<Button variant="outline" size="sm" onClick={load}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>} />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><div className="rounded-xl border border-border bg-card p-5"><Building2 className="h-5 w-5 text-primary" /><p className="mt-3 text-sm font-semibold">Organization</p><p className="mt-1 text-xs text-muted-foreground">{org.slug || org.id}</p></div><div className="rounded-xl border border-border bg-card p-5"><CreditCard className="h-5 w-5 text-primary" /><p className="mt-3 text-sm font-semibold">{plan?.name || org.billing_plan_code}</p><p className="mt-1 text-xs text-muted-foreground">{money(plan?.monthly_price_cents)} · {state.sub?.status || org.billing_status}</p></div><div className="rounded-xl border border-border bg-card p-5"><Users className="h-5 w-5 text-primary" /><p className="mt-3 text-sm font-semibold">{state.members.length} members</p><p className="mt-1 text-xs text-muted-foreground">You are {memberRole}</p></div><div className="rounded-xl border border-border bg-card p-5"><ShieldCheck className="h-5 w-5 text-primary" /><p className="mt-3 text-sm font-semibold">{state.entitlements.filter((e) => e.status === "active").length} entitlements</p><p className="mt-1 text-xs text-muted-foreground">Feature access is policy-controlled</p></div></div>
    <div className="grid gap-6 lg:grid-cols-2"><section className="rounded-xl border border-border bg-card"><div className="border-b border-border px-5 py-4"><h2 className="font-semibold">Usage this month</h2><p className="text-xs text-muted-foreground">Usage is tracked against the organization plan.</p></div><div className="space-y-3 p-5">{Object.keys(usage).length ? Object.entries(usage).map(([metric, quantity]) => <div key={metric} className="flex items-center justify-between rounded-lg border border-border p-3"><span className="text-sm capitalize">{metric.replaceAll("_", " ")}</span><Badge variant="outline">{quantity}{plan?.limits?.[metric] != null ? ` / ${plan.limits[metric]}` : ""}</Badge></div>) : <p className="text-sm text-muted-foreground">No usage recorded yet.</p>}</div></section><section className="rounded-xl border border-border bg-card"><div className="border-b border-border px-5 py-4"><h2 className="font-semibold">Access and licensing</h2><p className="text-xs text-muted-foreground">Entitlements granted to this organization.</p></div><div className="space-y-3 p-5">{state.entitlements.length ? state.entitlements.map((e) => <div key={e.entitlement_code} className="flex items-center justify-between rounded-lg border border-border p-3"><div className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-primary" /><span className="text-sm">{e.entitlement_code}</span></div><Badge className={e.status === "active" ? "bg-success/15 text-success" : "bg-warning/15 text-warning"}>{e.status}</Badge></div>) : <p className="text-sm text-muted-foreground">No custom entitlements. Plan features apply.</p>}</div></section></div>
    <section className="rounded-xl border border-border bg-card p-5"><div className="flex items-center justify-between"><div><h2 className="font-semibold">Members</h2><p className="text-xs text-muted-foreground">Role changes are restricted to organization admins.</p></div><Badge variant="outline">{canManage ? "Admin access" : "Read only"}</Badge></div><div className="mt-4 divide-y divide-border">{state.members.map((m) => <div key={`${m.organization_id}-${m.user_id}`} className="flex items-center justify-between py-3"><span className="font-mono text-xs text-muted-foreground">{m.user_id}</span><Badge variant="outline">{m.role}</Badge></div>)}</div></section>
  </div>;
}
