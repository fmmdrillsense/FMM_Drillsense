import { createClient } from "npm:@supabase/supabase-js@2";
const allowedOrigins = new Set(["https://fmmdrillsense.vercel.app", "http://localhost:3000"]);
const headersFor = (origin: string | null) => ({ ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin" } : {}), "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Expose-Headers": "content-disposition" });
const json = (body: unknown, status = 200, origin: string | null = null) => new Response(JSON.stringify(body), { status, headers: { ...headersFor(origin), "Content-Type": "application/json" } });
const tables: Record<string, { timeCol: string; wellCol: string | null }> = { drilling_data: { timeCol: "ts", wellCol: "well_id" }, alerts: { timeCol: "created_date", wellCol: "well_id" }, wells: { timeCol: "created_date", wellCol: "id" }, drilling_optimizations: { timeCol: "created_date", wellCol: "well_id" } };
function spreadsheetSafe(value: unknown) {
  if (value == null) return "";
  let text = typeof value === "object" ? JSON.stringify(value) : String(value);
  if (typeof value !== "number") { let i = 0; while (i < text.length && text.charCodeAt(i) <= 32) i++; if (["=", "+", "@", "-"].includes(text[i] || "")) text = "'" + text; }
  const quote = text.includes(",") || text.includes('"') || text.includes(String.fromCharCode(10)) || text.includes(String.fromCharCode(13));
  return quote ? `"${text.replaceAll('"', '""')}"` : text;
}
function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const columns = Array.from(rows.reduce((set, row) => { Object.keys(row).forEach((key) => set.add(key)); return set; }, new Set<string>()));
  return [columns.map(spreadsheetSafe).join(","), ...rows.map((row) => columns.map((column) => spreadsheetSafe(row[column])).join(","))].join(String.fromCharCode(13, 10));
}
function dateParam(value: unknown) { if (value == null || value === "") return null; if (typeof value !== "string" || value.length > 64) throw new Error("Date filters must be ISO date strings."); const date = new Date(value); if (!Number.isFinite(date.getTime())) throw new Error("Invalid date filter."); return date.toISOString(); }
Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (origin && !allowedOrigins.has(origin)) return json({ ok: false, message: "Origin not allowed." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: headersFor(origin) });
  if (req.method !== "POST") return json({ ok: false, message: "Method not allowed." }, 405, origin);
  try {
    const header = req.headers.get("authorization") || "", token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    if (!token) return json({ ok: false, message: "Sign in required." }, 401, origin);
    const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !service) return json({ ok: false, message: "Export service is not configured." }, 503, origin);
    const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth?.user) return json({ ok: false, message: "Sign in required." }, 401, origin);
    const { data: profile } = await db.from("profiles").select("default_org_id").eq("id", auth.user.id).maybeSingle();
    const { data: members } = await db.from("organization_members").select("organization_id").eq("user_id", auth.user.id);
    const orgIds = (members || []).map((member) => member.organization_id), orgId = orgIds.includes(profile?.default_org_id) ? profile.default_org_id : orgIds[0];
    if (!orgId) return json({ ok: false, message: "Organization membership required." }, 403, origin);
    const { data: org, error: orgError } = await db.from("organizations").select("billing_plan_code,billing_status,paid_until").eq("id", orgId).maybeSingle();
    if (orgError || !org) return json({ ok: false, message: "Organization not found." }, 403, origin);
    const { data: plan, error: planError } = await db.from("billing_plans").select("features").eq("code", org.billing_plan_code).maybeSingle();
    if (planError || plan?.features?.export !== true || !["active", "past_due"].includes(org.billing_status) || (org.billing_plan_code !== "pilot" && org.billing_plan_code !== "enterprise" && org.paid_until && new Date(org.paid_until).getTime() + 7 * 86400000 <= Date.now())) return json({ ok: false, message: "Data export is not included in this organization's current plan." }, 403, origin);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, message: "Invalid request body." }, 400, origin);
    const table = String(body.table ?? "drilling_data"), spec = tables[table];
    if (!spec) return json({ ok: false, message: "Unsupported export table." }, 400, origin);
    const limit = Math.min(Math.max(Number(body.limit) || 10000, 1), 50000), format = body.format === "json" ? "json" : "csv";
    let from: string | null, to: string | null;
    try { from = dateParam(body.from); to = dateParam(body.to); } catch (error) { return json({ ok: false, message: error instanceof Error ? error.message : "Invalid date." }, 400, origin); }
    if (from && to && from > to) return json({ ok: false, message: "The from date must not be after the to date." }, 400, origin);
    const wellId = body.well_id == null ? null : String(body.well_id);
    if (wellId && (wellId.length !== 36 || !wellId.includes("-"))) return json({ ok: false, message: "Invalid well ID." }, 400, origin);
    const rows: Record<string, unknown>[] = [];
    for (let offset = 0; offset < limit; offset += 1000) {
      let query = db.from(table).select("*").eq("organization_id", orgId).order(spec.timeCol, { ascending: true }).range(offset, Math.min(offset + 999, limit - 1));
      if (wellId && spec.wellCol) query = query.eq(spec.wellCol, wellId);
      if (from) query = query.gte(spec.timeCol, from);
      if (to) query = query.lte(spec.timeCol, to);
      const { data, error } = await query;
      if (error) { console.error("export query failed", error.message); return json({ ok: false, message: "Could not export these records." }, 500, origin); }
      rows.push(...(data || [])); if (!data || data.length < 1000) break;
    }
    if (format === "json") return json({ ok: true, table, count: rows.length, rows }, 200, origin);
    const filename = `drillsense_${table}_${new Date().toISOString().slice(0, 10)}.csv`;
    return new Response(toCsv(rows), { headers: { ...headersFor(origin), "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
  } catch (error) { console.error("export error", error instanceof Error ? error.message : String(error)); return json({ ok: false, message: "Export failed." }, 500, origin); }
});