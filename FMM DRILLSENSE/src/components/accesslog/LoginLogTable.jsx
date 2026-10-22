import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const PAGE_SIZE = 50;
const EXPORT_PAGE = 1000;
const EXPORT_MAX = 50000;
const METHOD = { password: "Email & password", google: "Google", access_code: "Access code" };
const EMAIL = { sent: "Emailed", failed: "Email failed", skipped: "Email off", pending: "Pending" };
const EMAIL_TONE = { sent: "bg-success/10 text-success", failed: "bg-critical/10 text-critical", skipped: "bg-secondary text-muted-foreground", pending: "bg-secondary text-muted-foreground" };

function applyFilters(query, { orgId, q, from, to }) {
  let next = query;
  if (orgId) next = next.eq("organization_id", orgId);
  const term = (q || "").replace(/[,()%*\\]/g, " ").trim();
  if (term) next = next.or(`full_name.ilike.%${term}%,job_role.ilike.%${term}%,company_name.ilike.%${term}%`);
  if (from) next = next.gte("logged_at", new Date(`${from}T00:00:00`).toISOString());
  if (to) next = next.lte("logged_at", new Date(`${to}T23:59:59.999`).toISOString());
  return next;
}

// Names and roles are typed by staff, so neutralise spreadsheet formulas before exporting.
const csvCell = (value) => {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

/** Permanent sign-in history. Read-only by design: the database refuses edits and deletes. */
export default function LoginLogTable({ orgId = null, showCompany = false }) {
  const [page, setPage] = useState(0);
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [exporting, setExporting] = useState(false);
  const filters = { orgId, q, from, to };

  const { data, isLoading, error, isFetching } = useQuery({
    queryKey: ["login-log", orgId, q, from, to, page],
    placeholderData: (previous) => previous,
    queryFn: async () => {
      const base = supabase.from("company_login_log").select("*", { count: "exact" });
      const { data: rows, error: err, count } = await applyFilters(base, filters).order("logged_at", { ascending: false }).range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
      if (err) throw err;
      return { rows: rows || [], count: count ?? 0 };
    },
  });

  const rows = data?.rows || [];
  const total = data?.count || 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const reset = (setter) => (event) => { setter(event.target.value); setPage(0); };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all = [];
      for (let offset = 0; offset < EXPORT_MAX; offset += EXPORT_PAGE) {
        const base = supabase.from("company_login_log").select("*");
        const { data: chunk, error: err } = await applyFilters(base, filters).order("logged_at", { ascending: false }).range(offset, offset + EXPORT_PAGE - 1);
        if (err) throw err;
        all.push(...(chunk || []));
        if (!chunk || chunk.length < EXPORT_PAGE) break;
      }
      const header = ["Date and time (UTC)", "Company", "Name", "Role", "Signed in with", "IP address", "Email alert"];
      const lines = all.map((r) => [new Date(r.logged_at).toISOString(), r.company_name, r.full_name, r.job_role, METHOD[r.login_method] || r.login_method, r.ip_address || "", EMAIL[r.email_status] || r.email_status].map(csvCell).join(","));
      const blob = new Blob([[header.map(csvCell).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `login-history-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="panel">
      <header className="panel-header">
        <h2 className="panel-title">Sign-in history ({total.toLocaleString()})</h2>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><Lock className="h-3.5 w-3.5" aria-hidden="true" /> Permanent record. Entries cannot be edited or deleted.</span>
      </header>
      <div className="flex flex-wrap items-end gap-3 border-b border-border p-4">
        <div className="space-y-1"><Label htmlFor="log-q">Search</Label><Input id="log-q" placeholder="Name, role or company" value={q} onChange={reset(setQ)} className="h-9 w-56" /></div>
        <div className="space-y-1"><Label htmlFor="log-from">From</Label><Input id="log-from" type="date" value={from} onChange={reset(setFrom)} className="h-9" /></div>
        <div className="space-y-1"><Label htmlFor="log-to">To</Label><Input id="log-to" type="date" value={to} onChange={reset(setTo)} className="h-9" /></div>
        <Button variant="outline" size="sm" className="ml-auto" onClick={exportCsv} disabled={exporting || total === 0}><Download className="mr-1.5 h-4 w-4" />{exporting ? "Preparing…" : "Export CSV"}</Button>
      </div>
      {error && <div role="alert" className="m-4 rounded-md border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error.message}</div>}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead><TableHead>Time</TableHead>
              {showCompany && <TableHead>Company</TableHead>}
              <TableHead>Name</TableHead><TableHead>Role</TableHead><TableHead>Signed in with</TableHead><TableHead>IP address</TableHead><TableHead>Email alert</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={showCompany ? 8 : 7} className="py-8 text-center text-muted-foreground">Loading…</TableCell></TableRow>}
            {!isLoading && rows.length === 0 && <TableRow><TableCell colSpan={showCompany ? 8 : 7} className="py-8 text-center text-muted-foreground">No sign-ins match.</TableCell></TableRow>}
            {rows.map((r) => {
              const at = new Date(r.logged_at);
              return (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap">{at.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">{at.toLocaleTimeString(undefined, { hour12: false, timeZoneName: "short" })}</TableCell>
                  {showCompany && <TableCell className="font-medium">{r.company_name}</TableCell>}
                  <TableCell className="font-medium">{r.full_name}</TableCell>
                  <TableCell>{r.job_role}</TableCell>
                  <TableCell>{METHOD[r.login_method] || r.login_method}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{r.ip_address || "—"}</TableCell>
                  <TableCell><Badge variant="outline" className={EMAIL_TONE[r.email_status] || ""}>{EMAIL[r.email_status] || r.email_status}</Badge></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <footer className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
        <span>Page {page + 1} of {pages}{isFetching ? " · updating…" : ""}</span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>Previous</Button>
          <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      </footer>
    </section>
  );
}
