import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { shortDate } from "@/lib/platform";

const STATUSES = ["new", "contacted", "qualified", "won", "lost"];

function LeadRow({ lead }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [notes, setNotes] = useState(lead.notes || "");
  const update = useMutation({
    mutationFn: async ({ status, notes: n }) => { const { error } = await supabase.rpc("admin_update_lead", { _id: lead.id, _status: status, _notes: n }); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-leads"] }); qc.invalidateQueries({ queryKey: ["admin-stats"] }); },
    onError: (e) => toast({ title: "Could not update lead", description: e.message, variant: "destructive" }),
  });
  return (
    <li className="space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{lead.full_name} <span className="font-normal text-muted-foreground">· {lead.role_title || "—"}</span></p>
          <p className="text-sm text-muted-foreground">{lead.company || "No company"} · <a className="text-primary hover:underline" href={`mailto:${lead.email}`}>{lead.email}</a></p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs uppercase tracking-wide text-muted-foreground">{lead.interest} · {shortDate(lead.created_at)}</span>
          <Select value={lead.status} onValueChange={(status) => update.mutate({ status, notes })}>
            <SelectTrigger className="h-8 w-32"><SelectValue /></SelectTrigger>
            <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      {lead.message && <p className="rounded-md bg-secondary px-3 py-2 text-sm">{lead.message}</p>}
      <Input aria-label="Internal notes" placeholder="Internal notes (saved when you leave the field)" value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (lead.notes || "") && update.mutate({ status: lead.status, notes })} />
    </li>
  );
}

export default function LeadsTab() {
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin-leads"],
    queryFn: async () => { const { data: rows, error: err } = await supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(200); if (err) throw err; return rows || []; },
  });
  return (
    <section className="panel">
      <header className="panel-header"><h2 className="panel-title">Sales leads ({data.length})</h2></header>
      {error && <div role="alert" className="m-4 rounded-md border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error.message}</div>}
      {isLoading ? <p className="empty-state">Loading…</p> : data.length === 0 ? <p className="empty-state">No leads yet. Demo and upgrade requests from the website appear here.</p> : <ul className="divide-y divide-border">{data.map((l) => <LeadRow key={l.id} lead={l} />)}</ul>}
    </section>
  );
}
