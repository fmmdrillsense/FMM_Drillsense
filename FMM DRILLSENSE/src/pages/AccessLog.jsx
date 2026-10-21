import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Download, KeyRound, Lock, ScrollText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/use-toast";
import { applyLogFilters, downloadLogCsv, EMAIL_LABEL, fmtDate, fmtTime, METHOD_LABEL } from "@/lib/accessLog";

const PAGE = 50;

function useCompany() {
  return useQuery({
    queryKey: ["my-company"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const { data: profile } = await supabase.from("profiles").select("default_org_id").eq("id", auth.user.id).maybeSingle();
      const orgId = profile?.default_org_id;
      if (!orgId) return null;
      const [{ data: org }, status] = await Promise.all([
        supabase.from("organizations").select("id,name,billing_email").eq("id", orgId).maybeSingle(),
        supabase.rpc("company_access_status", { _org: orgId }),
      ]);
      const access = Array.isArray(status.data) ? status.data[0] : status.data;
      return { id: orgId, name: org?.name, email: org?.billing_email, canView: !status.error, hasCode: Boolean(access?.has_code), codeUpdatedAt: access?.updated_at };
    },
  });
}

function AccessCodeCard({ company, onChanged }) {
  const { toast } = useToast();
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState("");
  const change = useMutation({
    mutationFn: async () => {
      if (code.trim().length < 6) throw new Error("The access code must be at least 6 characters.");
      if (code.trim() !== confirm.trim()) throw new Error("Access codes do not match.");
      const { error } = await supabase.rpc("set_company_access_code", { _org: company.id, _code: code.trim() });
      if (error) throw new Error(error.message.includes("forbidden") ? "Only the company account can change the access code." : error.message);
    },
    onSuccess: () => { setCode(""); setConfirm(""); onChanged(); toast({ title: "Access code changed", description: "Workers must use the new code from their next sign-in." }); },
    onError: (e) => toast({ title: "Could not change the code", description: e.message, variant: "destructive" }),
  });
  return (
    <section className="panel">
      <header className="panel-header">
        <h2 className="panel-title flex items-center gap-2"><KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />Company access code</h2>
        <Badge variant="outline" className={company.hasCode ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}>{company.hasCode ? `Set${company.codeUpdatedAt ? ` · ${fmtDate(company.codeUpdatedAt)}` : ""}` : "Not set"}</Badge>
      </header>
      <form className="grid gap-3 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); change.mutate(); }}>
        <div className="space-y-1.5"><Label htmlFor="new-code">New access code</Label><Input id="new-code" type="password" autoComplete="off" minLength={6} maxLength={64} value={code} onChange={(e) => setCode(e.target.value)} required /></div>
        <div className="space-y-1.5"><Label htmlFor="confirm-new-code">Confirm code</Label><Input id="confirm-new-code" type="password" autoComplete="off" minLength={6} maxLength={64} value={confirm} onChange={(e) => setConfirm(e.target.value)} required /></div>
        <Button type="submit" disabled={change.isPending}>{change.isPending ? "Saving…" : "Change code"}</Button>
      </form>
    </section>
  );
}

export default function AccessLog() {
  const company = useCompany();
  const [filters, setFilters] = useState({ from: "", to: "", search: "" });
  const [page, setPage] = useState(0);
  const orgId = company.data?.id;
  const canView = company.data?.canView;

  const log = useQuery({
    queryKey: ["access-log", orgId, filters, page],
    enabled: Boolean(orgId && canView),
    refetchInterval: 30_000,
    queryFn: async () => {
      const base = supabase.from("company_login_log").select("*", { count: "exact" }).eq("organization_id", orgId);
      const { data, count, error } = await applyLogFilters(base, filters).order("logged_at", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
      if (error) throw error;
      return { rows: data || [], count: count || 0 };
    },
  });

  const exportCsv = async () => {
    const base = supabase.from("company_login_log").select("*").eq("organization_id", orgId);
    const { data } = await applyLogFilters(base, filters).order("logged_at", { ascending: false }).limit(10000);
    downloadLogCsv(data || [], `${(company.data?.name || "company").replace(/[^a-z0-9]+/gi, "-")}-access-log.csv`);
  };

  const setFilter = (key) => (e) => { setPage(0); setFilters((f) => ({ ...f, [key]: e.target.value })); };
  const rows = log.data?.rows || [];
  const total = log.data?.count || 0;

  if (company.isLoading) return <div className="py-20 text-center text-sm text-muted-foreground">Loading…</div>;
  if (!company.data || !canView) {
    return (
      <div className="page">
        <PageHeader title="Access Log" description="Who entered the company workspace, and when." />
        <section className="panel p-8 text-center text-sm text-muted-foreground"><Lock className="mx-auto mb-3 h-6 w-6" aria-hidden="true" />Only the company account can open the access log.</section>
      </div>
    );
  }

  return (
    <div className="page space-y-6">
      <PageHeader
        title="Access Log"
        description={`Every sign-in to ${company.data.name}: date, time, full name and role. Entries are permanent and cannot be edited or deleted.`}
        actions={<Button variant="outline" onClick={exportCsv} disabled={!total}><Download className="h-4 w-4" />Export CSV</Button>}
      />

      <AccessCodeCard company={company.data} onChanged={() => company.refetch()} />

      <section className="panel">
        <header className="panel-header flex-wrap gap-3">
          <h2 className="panel-title flex items-center gap-2"><ScrollText className="h-4 w-4 text-primary" aria-hidden="true" />Sign-ins ({total})</h2>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1"><Label htmlFor="log-from" className="text-xs">From</Label><Input id="log-from" type="date" value={filters.from} onChange={setFilter("from")} className="h-8 w-40" /></div>
            <div className="space-y-1"><Label htmlFor="log-to" className="text-xs">To</Label><Input id="log-to" type="date" value={filters.to} onChange={setFilter("to")} className="h-8 w-40" /></div>
            <Input aria-label="Search name or role" placeholder="Search name or role…" value={filters.search} onChange={setFilter("search")} className="h-8 w-52" />
          </div>
        </header>
        {log.error && <div role="alert" className="m-4 rounded-md border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{log.error.message}</div>}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Date</TableHead><TableHead>Time</TableHead><TableHead>Full name</TableHead><TableHead>Role</TableHead><TableHead>Signed in with</TableHead><TableHead>IP address</TableHead><TableHead>Email alert</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {log.isLoading && <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">Loading…</TableCell></TableRow>}
              {!log.isLoading && rows.length === 0 && <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No sign-ins match.</TableCell></TableRow>}
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap">{fmtDate(r.logged_at)}</TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">{fmtTime(r.logged_at)}</TableCell>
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
        {total > PAGE && (
          <footer className="flex items-center justify-between border-t border-border px-5 py-3 text-sm text-muted-foreground">
            <span>Page {page + 1} of {Math.ceil(total / PAGE)}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button size="sm" variant="outline" disabled={(page + 1) * PAGE >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </footer>
        )}
      </section>
    </div>
  );
}
