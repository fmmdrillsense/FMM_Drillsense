import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Expose-Headers": "content-disposition" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const tables: Record<string, { timeCol: string; wellCol: string | null }> = { drilling_data: { timeCol: "ts", wellCol: "well_id" }, alerts: { timeCol: "created_date", wellCol: "well_id" }, wells: { timeCol: "created_date", wellCol: "id" }, drilling_optimizations: { timeCol: "created_date", wellCol: "well_id" } };
function csvCell(value: unknown) {
  if (value == null) return "";
  let text = typeof value === "object" ? JSON.stringify(value) : String(value);
  // Escape untrusted text that spreadsheet software could interpret as a formula.
  if (typeof value !== "number" && /^[\s-\u001f]*[=+@-]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const columns = Array.from(rows.reduce((set, row) => { Object.keys(row).forEach((key) => set.add(key)); return set; }, new Set<string>()));
  return [columns.map(csvCell).join(","), ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(","))].join("\r\n");
}
function dateParam(value: unknown) { if (value == null || value === "") return null; if (typeof value !== "string" || value.length > 64) throw new Error("Date filters must be ISO date strings."); const d = new Date(value); if (!Number.isFinite(d.getTime())) throw new Error("Invalid date filter."); return d.toISOString(); }
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ ok: false, message: "Method not allowed." }, 405);
  try {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ ok: false, message: "Sign in required." }, 401);
    const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !service) return json({ ok: false, message: "Export service is not configured." }, 503);
    const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth?.user) return json({ ok: false, message: "Sign in required." }, 401);
    const { data: profile } = await db.from("profiles").select("default_org_id").eq("id", auth.user.id).maybeSingle();
    const { data: members } = await db.from("organization_members").select("organization_id").eq("user_id", auth.user.id);
    const orgIds = (members || []).map((m) => m.organization_id);
    const orgId = orgIds.includes(profile?.default_org_id) ? profile.default_org_id : orgIds[0];
    if (!orgId) return json({ ok: false, message: "Organization membership required." }, 403);
    const { data: org, error: orgError } = await db.from("organizations").select("billing_plan_code,billing_status,paid_until").eq("id", orgId).maybeSingle();
    if (orgError || !org) return json({ ok: false, message: "Organization not found." }, 403);
    const { data: plan, error: planError } = await db.from("billing_plans").select("features").eq("code", org.billing_plan_code).maybeSingle();
    if (planError || plan?.features?.export !== true || !["active", "past_due"].includes(org.billing_status) || (org.billing_plan_code !== "pilot" && org.billing_plan_code !== "enterprise" && org.paid_until && new Date(org.paid_until).getTime() + 7 * 86400000 <= Date.now())) return json({ ok: false, message: "Data export is not included in this organization's current plan." }, 403);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, message: "Invalid request body." }, 400);
    const table = String(body.table ?? "drilling_data"), spec = tables[table];
    if (!spec) return json({ ok: false, message: `table must be one of ${Object.keys(tables).join(", ")}.` }, 400);
    const limit = Math.min(Math.max(Number(body.limit) || 10000, 1), 50000), format = body.format === "json" ? "json" : "csv";
    let from: string | null, to: string | null;
    try { from = dateParam(body.from); to = dateParam(body.to); } catch (error) { return json({ ok: false, message: error instanceof Error ? error.message : "Invalid date." }, 400); }
    if (from && to && from > to) return json({ ok: false, message: "The from date must not be after the to date." }, 400);
    const wellId = body.well_id == null ? null : String(body.well_id);
    if (wellId && !/^[0-9a-f-]{36}$/i.test(wellId)) return json({ ok: false, message: "Invalid well ID." }, 400);
    const rows: Record<string, unknown>[] = [];
    for (let offset = 0; offset < limit; offset += 1000) {
      let q = db.from(table).select("*").eq("organization_id", orgId).order(spec.timeCol, { ascending: true }).range(offset, Math.min(offset + 999, limit - 1));
      if (wellId && spec.wellCol) q = q.eq(spec.wellCol, wellId);
      if (from) q = q.gte(spec.timeCol, from);
      if (to) q = q.lte(spec.timeCol, to);
      const { data, error } = await q;
      if (error) { console.error("export query failed", error.message); return json({ ok: false, message: "Could not export these records." }, 500); }
      rows.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    if (format === "json") return json({ ok: true, table, count: rows.length, rows });
    const filename = `drillsense_${table}_${new Date().toISOString().slice(0, 10)}.csv`;
    return new Response(toCsv(rows), { headers: { ...cors, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
  } catch (error) { console.error("export error", error instanceof Error ? error.message : String(error)); return json({ ok: false, message: "Export failed." }, 500); }
});
