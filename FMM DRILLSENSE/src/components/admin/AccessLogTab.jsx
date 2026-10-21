import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { applyLogFilters, downloadLogCsv, EMAIL_LABEL, fmtDate, fmtTime, METHOD_LABEL } from "@/lib/accessLog";
import { useAdminOrgs } from "./OrganizationsTab";

/** Every company's permanent sign-in history, for the platform administrator. */
export default function AccessLogTab() {
  const { data: orgs = [] } = useAdminOrgs();
  const [org, setOrg] = useState("all");
  const [filters, setFilters] = useState({ from: "", to: "", search: "" });
  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));

  const build = () => {
    let q = supabase.from("company_login_log").select("*");
    if (org !== "all") q = q.eq("organization_id", org);
    return applyLogFilters(q, filters).order("logged_at", { ascending: false });
  };
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin-access-log", org, filters],
    refetchInterval: 30_000,
    queryFn: async () => { const { data: rows, error: err } = await build().limit(500); if (err) throw err; return rows || []; },
  });
  const exportCsv = async () => { const { data: rows } = await build().limit(10000); downloadLogCsv(rows || [], "drillsense-all-companies-access-log.csv"); };

  return (
    <section className="panel">
      <header className="panel-header flex-wrap gap-3">
        <h2 className="panel-title">Company sign-ins (permanent record)</h2>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Company</Label>
            <Select value={org} onValueChange={setOrg}>
              <SelectTrigger className="h-8 w-48"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All companies</SelectItem>{orgs.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1"><Label htmlFor="a-from" className="text-xs">From</Label><Input id="a-from" type="date" value={filters.from} onChange={setFilter("from")} className="h-8 w-40" /></div>
          <div className="space-y-1"><Label htmlFor="a-to" className="text-xs">To</Label><Input id="a-to" type="date" value={filters.to} onChange={setFilter("to")} className="h-8 w-40" /></div>
          <Input aria-label="Search name or role" placeholder="Name or role…" value={filters.search} onChange={setFilter("search")} className="h-8 w-44" />
          <Button size="sm" variant="outline" onClick={exportCsv} disabled={!data.length}><Download className="h-4 w-4" />CSV</Button>
        </div>
      </header>
      {error && <div role="alert" className="m-4 rounded-md border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error.message}</div>}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Time</TableHead><TableHead>Company</TableHead><TableHead>Full name</TableHead><TableHead>Role</TableHead><TableHead>Signed in with</TableHead><TableHead>IP</TableHead><TableHead>Email alert</TableHead></TableRow></TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">Loading…</TableCell></TableRow>}
            {!isLoading && data.length === 0 && <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">No sign-ins match.</TableCell></TableRow>}
            {data.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap">{fmtDate(r.logged_at)}</TableCell>
                <TableCell className="whitespace-nowrap font-mono text-xs">{fmtTime(r.logged_at)}</TableCell>
                <TableCell>{r.company_name}</TableCell>
                <TableCell className="font-medium">{r.full_name}</TableCell>
                <TableCell>{r.job_role}</TableCell>
                <TableCell>{METHOD_LABEL[r.login_method] || r.login_method}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">{r.ip_address || "—"}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{EMAIL_LABEL[r.email_status] || r.email_status}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
