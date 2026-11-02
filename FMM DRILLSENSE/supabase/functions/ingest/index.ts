import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-api-key", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
type Units = "field" | "metric" | "si";
const map: Record<string, { col: string; factor: Record<Units, number> }> = {
  bit_depth: { col: "bit_depth_ft", factor: { field: 1, metric: 3.28084, si: 3.28084 } }, hole_depth: { col: "hole_depth_ft", factor: { field: 1, metric: 3.28084, si: 3.28084 } },
  rop: { col: "rop_ft_hr", factor: { field: 1, metric: 3.28084, si: 11811.024 } }, wob: { col: "wob_klbs", factor: { field: 1, metric: 0.224809, si: 0.000224809 } }, rpm: { col: "rpm", factor: { field: 1, metric: 1, si: 1 } },
  torque: { col: "torque_kft_lbs", factor: { field: 1, metric: 0.737562, si: 0.000737562 } }, spp: { col: "spp_psi", factor: { field: 1, metric: 14.5038, si: 1 / 6894.757 } },
  flow_rate: { col: "flow_rate_gpm", factor: { field: 1, metric: 1 / 3.785412, si: 15850.32 } }, flow_out: { col: "flow_out_gpm", factor: { field: 1, metric: 1 / 3.785412, si: 15850.32 } },
  mud_weight_in: { col: "mud_weight_in_ppg", factor: { field: 1, metric: 8.345404, si: 0.008345404 } }, mud_weight_out: { col: "mud_weight_out_ppg", factor: { field: 1, metric: 8.345404, si: 0.008345404 } }, ecd: { col: "ecd_ppg", factor: { field: 1, metric: 8.345404, si: 0.008345404 } },
  pit_volume: { col: "pit_volume_bbl", factor: { field: 1, metric: 6.289811, si: 6.289811 } }, gas_units: { col: "gas_units", factor: { field: 1, metric: 1, si: 1 } }, hook_load: { col: "hook_load_klbs", factor: { field: 1, metric: 0.224809, si: 0.000224809 } }, block_position: { col: "block_position_ft", factor: { field: 1, metric: 3.28084, si: 3.28084 } }, annular_pressure: { col: "annular_pressure_psi", factor: { field: 1, metric: 14.5038, si: 1 / 6894.757 } },
};
const canonical = new Set([...Object.values(map).map((v) => v.col), "mud_temp_out_f"]);
function tempF(value: number, units: Units) { return units === "metric" ? value * 9 / 5 + 32 : units === "si" ? (value - 273.15) * 9 / 5 + 32 : value; }
async function sha256(value: string) { const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)); return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join(""); }
async function readJsonLimited(req: Request, maxBytes: number) {
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new Error("Request body too large.");
  if (!req.body) throw new Error("Request body is empty.");
  const reader = req.body.getReader(), chunks: Uint8Array[] = [];
  let total = 0;
  while (true) { const { done, value } = await reader.read(); if (done) break; total += value.byteLength; if (total > maxBytes) { await reader.cancel(); throw new Error("Request body too large."); } chunks.push(value); }
  const bytes = new Uint8Array(total); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ ok: false, message: "Method not allowed." }, 405);
  try {
    const rawKey = req.headers.get("x-api-key") || "";
    if (!rawKey.startsWith("dsk_")) return json({ ok: false, message: "Missing or malformed x-api-key." }, 401);
    const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !service) return json({ ok: false, message: "Ingestion service is not configured." }, 503);
    const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: key, error: keyError } = await db.from("api_keys").select("id,organization_id,scopes,revoked_at").eq("key_hash", await sha256(rawKey)).maybeSingle();
    if (keyError || !key || key.revoked_at || !Array.isArray(key.scopes) || !key.scopes.includes("ingest")) return json({ ok: false, message: "Invalid or revoked API key." }, 401);
    const { data: org, error: orgError } = await db.from("organizations").select("billing_plan_code,billing_status,paid_until").eq("id", key.organization_id).maybeSingle();
    if (orgError || !org) return json({ ok: false, message: "Organization not found." }, 403);
    const { data: plan, error: planError } = await db.from("billing_plans").select("features").eq("code", org.billing_plan_code).maybeSingle();
    if (planError || plan?.features?.api_access !== true || !["active", "past_due"].includes(org.billing_status) || (org.billing_plan_code !== "pilot" && org.billing_plan_code !== "enterprise" && org.paid_until && new Date(org.paid_until).getTime() + 7 * 86400000 <= Date.now())) return json({ ok: false, message: "API ingestion is not enabled for this organization plan." }, 403);

    let body: any;
    try { body = await readJsonLimited(req, 2_000_000); } catch (error) { return json({ ok: false, message: error instanceof Error ? error.message : "Invalid JSON." }, 400); }
    const units = body?.units ?? "field";
    if (!["field", "metric", "si"].includes(units)) return json({ ok: false, message: "units must be field, metric, or si." }, 400);
    const source = String(body?.source ?? "api").slice(0, 100);
    const records: unknown[] = Array.isArray(body?.records) ? body.records : body?.record ? [body.record] : [];
    if (!records.length) return json({ ok: false, message: "No records supplied." }, 400);
    if (records.length > 5000) return json({ ok: false, message: "Maximum 5000 records per request." }, 413);
    const orgId = key.organization_id as string;
    const requestWellId = body?.well_id == null ? null : String(body.well_id);
    const requestedWellIds = new Set<string>(requestWellId ? [requestWellId] : []);
    for (const record of records) if (record && typeof record === "object" && (record as Record<string, unknown>).well_id) requestedWellIds.add(String((record as Record<string, unknown>).well_id));
    let validWellIds = new Set<string>();
    if (requestedWellIds.size) {
      const { data: wells, error } = await db.from("wells").select("id").eq("organization_id", orgId).in("id", [...requestedWellIds]);
      if (error) return json({ ok: false, message: "Could not validate well ownership." }, 500);
      validWellIds = new Set((wells || []).map((w) => w.id));
      if ([...requestedWellIds].some((id) => !validWellIds.has(id))) return json({ ok: false, message: "One or more wells do not belong to this API key's organization." }, 403);
    }
    const rejected: Array<{ index: number; reason: string }> = [];
    const rows = records.map((record, i) => {
      if (!record || typeof record !== "object" || Array.isArray(record)) { rejected.push({ index: i, reason: "record must be an object" }); return null; }
      const r = record as Record<string, unknown>;
      const row: Record<string, unknown> = { organization_id: orgId, well_id: r.well_id ? String(r.well_id) : requestWellId, source, source_unit_system: units, quality_flag: "ok", data: { raw: r } };
      const timestamp = r.ts ?? r.timestamp ?? r.time;
      if (timestamp != null) { const date = new Date(typeof timestamp === "number" && timestamp < 1e12 ? timestamp * 1000 : timestamp as string | number); if (!Number.isFinite(date.getTime())) { rejected.push({ index: i, reason: "invalid timestamp" }); return null; } row.ts = date.toISOString(); }
      let numeric = 0;
      for (const [field, value] of Object.entries(r)) {
        if (field === "well_id" || field === "ts" || field === "timestamp" || field === "time" || value == null || value === "" || typeof value === "object") continue;
        const n = Number(value); if (!Number.isFinite(n)) continue;
        if (map[field]) { row[map[field].col] = n * map[field].factor[units as Units]; numeric++; }
        else if (field === "mud_temp_out") { row.mud_temp_out_f = tempF(n, units as Units); numeric++; }
        else if (canonical.has(field)) { row[field] = n; numeric++; }
      }
      if (!numeric) { rejected.push({ index: i, reason: "no recognised numeric channels" }); return null; }
      return row;
    }).filter((row): row is Record<string, unknown> => row !== null);
    let inserted = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await db.from("drilling_data").insert(rows.slice(i, i + 500));
      if (error) { console.error("ingest insert failed", error.message); return json({ ok: false, message: "Some records could not be stored.", inserted }, 500); }
      inserted += Math.min(500, rows.length - i);
    }
    await db.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
    return json({ ok: true, inserted, rejected, stored_units: "field" });
  } catch (error) { console.error("ingest error", error instanceof Error ? error.message : String(error)); return json({ ok: false, message: "Ingestion failed." }, 500); }
});
