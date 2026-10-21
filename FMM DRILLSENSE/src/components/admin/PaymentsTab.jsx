import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { money } from "@/lib/platform";
import { useAdminOrgs } from "./OrganizationsTab";

/** Payments recorded by the administrator (and any provider billing events). Record new ones from Companies > Manage. */
export default function PaymentsTab() {
  const { data: orgs = [] } = useAdminOrgs();
  const names = Object.fromEntries(orgs.map((o) => [o.id, o.name]));
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin-payments"],
    queryFn: async () => { const { data: rows, error: err } = await supabase.from("billing_events").select("*").order("created_at", { ascending: false }).limit(500); if (err) throw err; return rows || []; },
  });
  const total = data.filter((e) => e.event_type === "payment.recorded").reduce((sum, e) => sum + (Number(e.payload?.amount_cents) || 0), 0);
  return (
    <section className="panel">
      <header className="panel-header">
        <h2 className="panel-title">Payments</h2>
        <span className="text-sm text-muted-foreground">Recorded total <b className="font-mono text-foreground">{money(total)}</b></span>
      </header>
      {error && <div role="alert" className="m-4 rounded-md border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error.message}</div>}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Company</TableHead><TableHead>Event</TableHead><TableHead className="text-right">Amount</TableHead><TableHead>Reference</TableHead><TableHead>Source</TableHead></TableRow></TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Loading…</TableCell></TableRow>}
            {!isLoading && data.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No payments yet. Record one from Companies → Manage.</TableCell></TableRow>}
            {data.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="whitespace-nowrap">{new Date(e.created_at).toLocaleString()}</TableCell>
                <TableCell className="font-medium">{names[e.organization_id] || "—"}</TableCell>
                <TableCell className="font-mono text-xs">{e.event_type}</TableCell>
                <TableCell className="text-right font-mono">{e.payload?.amount_cents ? money(e.payload.amount_cents) : "—"}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{e.payload?.reference || "—"}</TableCell>
                <TableCell className="capitalize">{e.provider}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
