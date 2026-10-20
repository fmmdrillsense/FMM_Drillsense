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

function ManageDialog({ org, onClose }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [plan, setPlan] = useState(org.plan_code || "pilot");
  const [status, setStatus] = useState(org.status || "trial");
  const [days, setDays] = useState(14);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-orgs"] }); qc.invalidateQueries({ queryKey: ["admin-stats"] }); };
  const save = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc("admin_set_org_plan", { _org: org.id, _plan: plan, _status: status }); if (error) throw error; },
    onSuccess: () => { refresh(); toast({ title: "Subscription updated", description: org.name }); onClose(); },
    onError: (e) => toast({ title: "Update failed", description: e.message, variant: "destructive" }),
  });
  const extend = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc("admin_extend_trial", { _org: org.id, _days: Number(days) || 14 }); if (error) throw error; },
    onSuccess: () => { refresh(); toast({ title: "Trial extended", description: `${days} days added for ${org.name}` }); onClose(); },
    onError: (e) => toast({ title: "Could not extend trial", description: e.message, variant: "destructive" }),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{org.name}</DialogTitle>
          <DialogDescription>Change the plan or status after a signed order form or confirmed payment. Every change is written to the audit log.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="space-y-1.5">
            <Label>Plan</Label>
            <Select value={plan} onValueChange={setPlan}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{PLANS.map((p) => <SelectItem key={p.code} value={p.code}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="flex items-end gap-2 rounded-md border border-border p-3">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="extend-days">Extend trial (days)</Label>
              <Input id="extend-days" type="number" min={1} max={90} value={days} onChange={(e) => setDays(e.target.value)} />
            </div>
            <Button type="button" variant="outline" onClick={() => extend.mutate()} disabled={extend.isPending}>Extend</Button>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save changes"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function OrganizationsTab() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin-orgs"],
    queryFn: async () => { const { data: rows, error: err } = await supabase.rpc("admin_list_organizations"); if (err) throw err; return rows || []; },
  });
  const rows = data.filter((o) => `${o.name} ${o.slug}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <section className="panel">
      <header className="panel-header">
        <h2 className="panel-title">Customer organizations ({data.length})</h2>
        <Input aria-label="Search organizations" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} className="h-8 max-w-[14rem]" />
      </header>
      {error && <div role="alert" className="m-4 rounded-md border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error.message}</div>}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Organization</TableHead><TableHead>Plan</TableHead><TableHead>Status</TableHead>
              <TableHead className="text-right">Users</TableHead><TableHead className="text-right">Wells</TableHead>
              <TableHead className="text-right">MRR</TableHead><TableHead>Trial ends</TableHead><TableHead>Created</TableHead><TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={9} className="py-8 text-center text-muted-foreground">Loading…</TableCell></TableRow>}
            {!isLoading && rows.length === 0 && <TableRow><TableCell colSpan={9} className="py-8 text-center text-muted-foreground">No organizations match.</TableCell></TableRow>}
            {rows.map((o) => (
              <TableRow key={o.id}>
                <TableCell className="font-medium">{o.name}</TableCell>
                <TableCell className="capitalize">{o.plan_code}</TableCell>
                <TableCell><Badge variant="outline" className={tone[o.status] || ""}>{String(o.status).replace("_", " ")}</Badge></TableCell>
                <TableCell className="text-right font-mono">{o.members}</TableCell>
                <TableCell className="text-right font-mono">{o.wells}</TableCell>
                <TableCell className="text-right font-mono">{o.status === "active" ? money(o.monthly_cents) : "—"}</TableCell>
                <TableCell>{o.status === "trial" ? shortDate(o.trial_ends_at) : "—"}</TableCell>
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
