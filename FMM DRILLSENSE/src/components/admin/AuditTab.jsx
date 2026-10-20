import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function AuditTab() {
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin-audit"],
    queryFn: async () => { const { data: rows, error: err } = await supabase.from("platform_audit_events").select("*").order("created_at", { ascending: false }).limit(200); if (err) throw err; return rows || []; },
  });
  return (
    <section className="panel">
      <header className="panel-header"><h2 className="panel-title">Administrative audit trail</h2></header>
      {error && <div role="alert" className="m-4 rounded-md border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error.message}</div>}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Action</TableHead><TableHead>Target</TableHead><TableHead>Details</TableHead></TableRow></TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">Loading…</TableCell></TableRow>}
            {!isLoading && data.length === 0 && <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No administrative actions recorded yet.</TableCell></TableRow>}
            {data.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="whitespace-nowrap">{new Date(e.created_at).toLocaleString()}</TableCell>
                <TableCell className="font-mono text-xs">{e.action}</TableCell>
                <TableCell className="font-mono text-xs">{e.target_type}:{String(e.target_id || "").slice(0, 8)}</TableCell>
                <TableCell className="max-w-md truncate font-mono text-xs text-muted-foreground">{JSON.stringify(e.metadata)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
