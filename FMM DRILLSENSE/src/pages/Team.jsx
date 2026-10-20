import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, Trash2, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import PageHeader from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { friendlyError, shortDate, useEntitlements } from "@/lib/platform";

const ROLES = [
  { value: "admin", label: "Admin", hint: "Manage team, settings and data sources" },
  { value: "engineer", label: "Engineer", hint: "Create and edit wells, alerts and analyses" },
  { value: "viewer", label: "Viewer", hint: "Read-only access" },
];

export default function Team() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: ent } = useEntitlements();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("engineer");

  const { data, isLoading, error } = useQuery({
    queryKey: ["team"],
    queryFn: async () => {
      const { data: orgId, error: orgErr } = await supabase.rpc("current_org_id");
      if (orgErr) throw orgErr;
      const [{ data: members, error: mErr }, { data: invites, error: iErr }, { data: me }] = await Promise.all([
        supabase.from("organization_members").select("user_id,role,created_date").eq("organization_id", orgId).order("created_date"),
        supabase.from("organization_invites").select("id,email,role,created_at,expires_at,accepted_at").eq("organization_id", orgId).is("accepted_at", null).order("created_at", { ascending: false }),
        supabase.auth.getUser(),
      ]);
      if (mErr) throw mErr;
      const ids = (members || []).map((m) => m.user_id);
      const { data: profiles } = ids.length ? await supabase.from("profiles").select("id,email,full_name").in("id", ids) : { data: [] };
      const byId = Object.fromEntries((profiles || []).map((p) => [p.id, p]));
      return {
        orgId, meId: me?.user?.id,
        invites: iErr ? [] : invites || [],
        members: (members || []).map((m) => ({ ...m, profile: byId[m.user_id] })),
      };
    },
  });

  const myRole = data?.members.find((m) => m.user_id === data.meId)?.role;
  const canManage = myRole === "owner" || myRole === "admin";
  const refresh = () => { qc.invalidateQueries({ queryKey: ["team"] }); qc.invalidateQueries({ queryKey: ["entitlements"] }); };

  const invite = useMutation({
    mutationFn: async () => { const { error: err } = await supabase.rpc("invite_member", { _org: data.orgId, _email: email, _role: role }); if (err) throw err; },
    onSuccess: () => { toast({ title: "Invitation created", description: `${email} can now register with that email address to join your workspace.` }); setEmail(""); refresh(); },
    onError: (e) => toast({ title: "Could not invite", description: friendlyError(e), variant: "destructive" }),
  });
  const changeRole = useMutation({
    mutationFn: async ({ userId, next }) => { const { error: err } = await supabase.from("organization_members").update({ role: next }).eq("organization_id", data.orgId).eq("user_id", userId); if (err) throw err; },
    onSuccess: refresh,
    onError: (e) => toast({ title: "Could not change role", description: friendlyError(e), variant: "destructive" }),
  });
  const removeMember = useMutation({
    mutationFn: async (userId) => { const { error: err } = await supabase.from("organization_members").delete().eq("organization_id", data.orgId).eq("user_id", userId); if (err) throw err; },
    onSuccess: refresh,
    onError: (e) => toast({ title: "Could not remove member", description: friendlyError(e), variant: "destructive" }),
  });
  const cancelInvite = useMutation({
    mutationFn: async (id) => { const { error: err } = await supabase.from("organization_invites").delete().eq("id", id); if (err) throw err; },
    onSuccess: refresh,
  });

  const seatLimit = ent?.limits?.seats;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <PageHeader title="Team" description="Invite colleagues to your private workspace. Everyone here sees only your organization's wells and data." />
      {error && <div role="alert" className="rounded-md border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical">{error.message}</div>}

      {canManage && (
        <section className="panel">
          <header className="panel-header">
            <h2 className="panel-title flex items-center gap-2"><UserPlus className="h-4 w-4 text-gray-500" aria-hidden="true" /> Invite a colleague</h2>
            {ent && <span className="text-xs text-muted-foreground">{ent.usage?.seats ?? 0} of {seatLimit ?? "unlimited"} seats used</span>}
          </header>
          <form className="grid gap-3 p-4 sm:grid-cols-[1fr_11rem_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); invite.mutate(); }}>
            <div className="space-y-1.5"><Label htmlFor="invite-email">Work email</Label><Input id="invite-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="engineer@company.com" /></div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={role} onValueChange={setRole}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ROLES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent></Select>
            </div>
            <Button type="submit" disabled={invite.isPending || !data}><Mail className="h-4 w-4" aria-hidden="true" /> {invite.isPending ? "Inviting…" : "Invite"}</Button>
          </form>
          <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">The invited person registers with this exact email address and is placed in your workspace automatically. Invitations expire after 14 days.</p>
        </section>
      )}

      <section className="panel">
        <header className="panel-header"><h2 className="panel-title">Members ({data?.members.length ?? 0})</h2></header>
        {isLoading ? <p className="empty-state">Loading…</p> : (
          <ul className="divide-y divide-border">
            {data?.members.map((m) => (
              <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{m.profile?.full_name || m.profile?.email || m.user_id}{m.user_id === data.meId && <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span>}</p>
                  <p className="truncate text-xs text-muted-foreground">{m.profile?.email} · joined {shortDate(m.created_date)}</p>
                </div>
                <div className="flex items-center gap-2">
                  {m.role === "owner" || !canManage || m.user_id === data.meId ? (
                    <Badge variant="outline" className="capitalize">{m.role}</Badge>
                  ) : (
                    <>
                      <Select value={m.role} onValueChange={(next) => changeRole.mutate({ userId: m.user_id, next })}>
                        <SelectTrigger className="h-8 w-32"><SelectValue /></SelectTrigger>
                        <SelectContent>{ROLES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
                      </Select>
                      <Button size="icon" variant="ghost" aria-label={`Remove ${m.profile?.email || "member"}`} onClick={() => window.confirm("Remove this person from your workspace?") && removeMember.mutate(m.user_id)}><Trash2 className="h-4 w-4" /></Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {canManage && data?.invites.length > 0 && (
        <section className="panel">
          <header className="panel-header"><h2 className="panel-title">Pending invitations</h2></header>
          <ul className="divide-y divide-border">
            {data.invites.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div><p className="font-medium">{i.email}</p><p className="text-xs text-muted-foreground capitalize">{i.role} · expires {shortDate(i.expires_at)}</p></div>
                <Button size="sm" variant="ghost" onClick={() => cancelInvite.mutate(i.id)}>Cancel</Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
