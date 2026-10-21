import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/use-toast";
import { money, shortDate } from "@/lib/platform";
import { PLANS } from "@/lib/plans";

const STATUSES = ["trial", "active", "past_due", "paused", "cancelled"];
const tone = { active: "bg-success/10 text-success", trial: "bg-primary/10 text-primary", past_due: "bg-warning/10 text-warning", paused: "bg-secondary text-muted-foreground", cancelled: "bg-critical/10 text-critical" };

export const useAdminOrgs = () => useQuery({
  queryKey: ["admin-orgs"],
  queryFn: async () => { const { data: rows, error: err } = await supabase.rpc("admin_list_organizations"); if (err) throw err; return rows || []; },
});

function Block({ title, children }) {
  return <div className="space-y-3 rounded-md border border-border p-3"><p className="text-sm font-medium">{title}</p>{children}</div>;
}

function ManageDialog({ org, onClose }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [plan, setPlan] = useState(org.plan_code || "pilot");
  const [status, setStatus] = useState(org.status || "trial");
  const [days, setDays] = useState(14);
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [code, setCode] = useState("");
  const refresh = () => ["admin-orgs", "admin-stats", "admin-payments", "admin-audit"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const fail = (title) => (e) => toast({ title, description: e.message, variant: "destructive" });

  const save = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc("admin_set_org_plan", { _org: org.id, _plan: plan, _status: status }); if (error) throw error; },
    onSuccess: () => { refresh(); toast({ title: "Subscription updated", description: org.name }); onClose(); },
    onError: fail("Update failed"),
  });
  const extend = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc("admin_extend_trial", { _org: org.id, _days: Number(days) || 14 }); if (error) throw error; },
    onSuccess: () => { refresh(); toast({ title: "Trial extended", description: `${days} days added for ${org.name}` }); },
    onError: fail("Could not extend trial"),
  });
  const pay = useMutation({
    mutationFn: async () => {
      const cents = Math.round(Number(amount) * 100);
      if (!cents || cents <= 0) throw new Error("Enter the amount received.");
      const { error } = await supabase.rpc("admin_record_payment", { _org: org.id, _amount_cents: cents, _reference: reference.trim() });
      if (error) throw error;
    },
    onSuccess: () => { refresh(); setAmount(""); setReference(""); setStatus("active"); toast({ title: "Payment recorded", description: `${org.name} is now active.` }); },
    onError: fail("Could not record payment"),
  });
  const resetCode = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc("set_company_access_code", { _org: org.id, _code: code.trim() }); if (error) throw error; },
    onSuccess: () => { refresh(); setCode(""); toast({ title: "Access code reset", description: `Give the new code to ${org.name} securely.` }); },
    onError: fail("Could not reset the code"),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{org.name}</DialogTitle>
          <DialogDescription>{org.company_email || "No company email"} · every change is written to the audit trail.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <Block title="Plan and access">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Plan</Label>
                <Select value={plan} onValueChange={setPlan}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PLANS.map((p) => <SelectItem key={p.code} value={p.code}>{p.name}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}</SelectContent></Select>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Paused or cancelled companies cannot sign their staff in.</p>
            <Button className="w-full" onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save plan and status"}</Button>
          </Block>
          <Block title="Record a payment">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="pay-amount">Amount (USD)</Label><Input id="pay-amount" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="pay-ref">Reference</Label><Input id="pay-ref" placeholder="Invoice / transfer ref" value={reference} onChange={(e) => setReference(e.target.value)} /></div>
            </div>
            <Button variant="outline" className="w-full" onClick={() => pay.mutate()} disabled={pay.isPending}>{pay.isPending ? "Recording…" : "Record payment and activate"}</Button>
          </Block>
          <Block title="Extend trial">
            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-1.5"><Label htmlFor="extend-days">Days</Label><Input id="extend-days" type="number" min={1} max={90} value={days} onChange={(e) => setDays(e.target.value)} /></div>
              <Button type="button" variant="outline" onClick={() => extend.mutate()} disabled={extend.isPending}>Extend</Button>
            </div>
          </Block>
          <Block title={`Company access code · ${org.has_access_code ? "set" : "not set"}`}>
            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-1.5"><Label htmlFor="reset-code">New code (6+ characters)</Label><Input id="reset-code" type="password" autoComplete="off" minLength={6} maxLength={64} value={code} onChange={(e) => setCode(e.target.value)} /></div>
              <Button type="button" variant="outline" onClick={() => resetCode.mutate()} disabled={resetCode.isPending || code.trim().length < 6}>Reset</Button>
            </div>
          </Block>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function OrganizationsTab() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const { data = [], isLoading, error } = useAdminOrgs();
  const rows = data.filter((o) => `${o.name} ${o.slug} ${o.company_email || ""}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <section className="panel">
      <header className="panel-header">
        <h2 className="panel-title">Companies using FMM DrillSense ({data.length})</h2>
        <Input aria-label="Search companies" placeholder="Search name or email…" value={query} onChange={(e) => setQuery(e.target.value)} className="h-8 max-w-[16rem]" />
      </header>
      {error && <div role="alert" className="m-4 rounded-md border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error.message}</div>}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Company</TableHead><TableHead>Plan</TableHead><TableHead>Status</TableHead>
              <TableHead className="text-right">Users</TableHead><TableHead className="text-right">Wells</TableHead>
              <TableHead className="text-right">MRR</TableHead><TableHead>Access code</TableHead><TableHead>Last sign-in</TableHead>
              <TableHead className="text-right">Sign-ins 30d</TableHead><TableHead>Joined</TableHead><TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={11} className="py-8 text-center text-muted-foreground">Loading…</TableCell></TableRow>}
            {!isLoading && rows.length === 0 && <TableRow><TableCell colSpan={11} className="py-8 text-center text-muted-foreground">No companies match.</TableCell></TableRow>}
            {rows.map((o) => (
              <TableRow key={o.id}>
                <TableCell><p className="font-medium">{o.name}</p><p className="text-xs text-muted-foreground">{o.company_email || "—"}</p></TableCell>
                <TableCell className="capitalize">{o.plan_code}</TableCell>
                <TableCell><Badge variant="outline" className={tone[o.status] || ""}>{String(o.status).replace("_", " ")}</Badge></TableCell>
                <TableCell className="text-right font-mono">{o.members}</TableCell>
                <TableCell className="text-right font-mono">{o.wells}</TableCell>
                <TableCell className="text-right font-mono">{o.status === "active" ? money(o.monthly_cents) : "—"}</TableCell>
                <TableCell>{o.has_access_code ? <span className="text-success">Set</span> : <span className="text-warning">Missing</span>}</TableCell>
                <TableCell className="whitespace-nowrap">{o.last_login_at ? new Date(o.last_login_at).toLocaleString() : "—"}</TableCell>
                <TableCell className="text-right font-mono">{o.logins_30d}</TableCell>
                <TableCell>{shortDate(o.created_date)}</TableCell>
                <TableCell className="text-right"><Button size="sm" variant="outline" onClick={() => setSelected(o)}>Manage</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {selected && <ManageDialog org={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}
