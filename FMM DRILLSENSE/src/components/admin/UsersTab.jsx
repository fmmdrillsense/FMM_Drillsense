import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { shortDate } from "@/lib/platform";

export default function UsersTab() {
  const [query, setQuery] = useState("");
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => { const { data: rows, error: err } = await supabase.rpc("admin_list_users"); if (err) throw err; return rows || []; },
  });
  const rows = data.filter((u) => `${u.email} ${u.full_name} ${u.org_name}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <section className="panel">
      <header className="panel-header">
        <h2 className="panel-title">All users ({data.length})</h2>
        <Input aria-label="Search users" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} className="h-8 max-w-[14rem]" />
      </header>
      {error && <div role="alert" className="m-4 rounded-md border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error.message}</div>}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow><TableHead>User</TableHead><TableHead>Organization</TableHead><TableHead>Role</TableHead><TableHead>Joined</TableHead><TableHead>Last sign-in</TableHead></TableRow></TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">Loading…</TableCell></TableRow>}
            {rows.map((u) => (
              <TableRow key={`${u.user_id}-${u.org_name}`}>
                <TableCell><div className="font-medium">{u.full_name || u.email}</div><div className="text-xs text-muted-foreground">{u.email}</div></TableCell>
                <TableCell>{u.org_name || "—"}</TableCell>
                <TableCell>{u.platform_role === "admin" && u.org_role === "owner" ? <Badge variant="outline">{u.org_role}</Badge> : <span className="capitalize">{u.org_role || "—"}</span>}</TableCell>
                <TableCell>{shortDate(u.created_at)}</TableCell>
                <TableCell>{shortDate(u.last_sign_in_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
