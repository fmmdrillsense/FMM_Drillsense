import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const required = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_TEST_USER_A_EMAIL", "SUPABASE_TEST_USER_A_PASSWORD", "SUPABASE_TEST_USER_B_EMAIL", "SUPABASE_TEST_USER_B_PASSWORD"];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  console.warn(`Tenant isolation integration test skipped: missing ${missing.join(", ")}`);
  process.exit(0);
}

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY;
const makeClient = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const a = makeClient();
const b = makeClient();
const login = async (client, email, password) => { const result = await client.auth.signInWithPassword({ email, password }); assert.ifError(result.error); assert.ok(result.data.user?.id); return result.data.user; };
const userA = await login(a, process.env.SUPABASE_TEST_USER_A_EMAIL, process.env.SUPABASE_TEST_USER_A_PASSWORD);
const userB = await login(b, process.env.SUPABASE_TEST_USER_B_EMAIL, process.env.SUPABASE_TEST_USER_B_PASSWORD);
assert.notEqual(userA.id, userB.id, "tenant test users must be distinct");
const ownA = await a.from("drilling_episodes").select("id,organization_id").limit(10);
const ownB = await b.from("drilling_episodes").select("id,organization_id").limit(10);
assert.ifError(ownA.error); assert.ifError(ownB.error);
const orgsA = new Set((ownA.data || []).map((row) => row.organization_id).filter(Boolean));
const orgsB = new Set((ownB.data || []).map((row) => row.organization_id).filter(Boolean));
assert.ok(orgsA.size > 0 && orgsB.size > 0, "each test user must belong to an organization with episode data");
assert.ok([...orgsA].every((org) => !orgsB.has(org)), "test users must belong to separate organizations");
const crossTables = ["wells", "alerts", "drilling_data", "drilling_episodes", "drilling_measurements", "drilling_measurements_raw"];
for (const table of crossTables) {
  const [readA, readB] = await Promise.all([a.from(table).select("id,organization_id").limit(100), b.from(table).select("id,organization_id").limit(100)]);
  assert.ifError(readA.error); assert.ifError(readB.error);
  for (const row of readA.data || []) assert.ok(orgsA.has(row.organization_id), `${table}: user A crossed tenant boundary`);
  for (const row of readB.data || []) assert.ok(orgsB.has(row.organization_id), `${table}: user B crossed tenant boundary`);
}
const foreignOrg = [...orgsB][0];
const deniedInsert = await a.from("alerts").insert({ organization_id: foreignOrg, title: "tenant isolation probe", severity: "warning", status: "active", type: "security_test" });
assert.ok(deniedInsert.error, "cross-tenant insert must be denied");
const foreignRow = (ownB.data || []).find((row) => row.id);
if (foreignRow) {
  const deniedUpdate = await a.from("drilling_episodes").update({ updated_at: new Date().toISOString() }).eq("id", foreignRow.id);
  assert.ok(deniedUpdate.error || deniedUpdate.data?.length === 0, "cross-tenant update must be denied");
  const deniedDelete = await a.from("drilling_episodes").delete().eq("id", foreignRow.id);
  assert.ok(deniedDelete.error || deniedDelete.data?.length === 0, "cross-tenant delete must be denied");
}
await Promise.all([a.auth.signOut(), b.auth.signOut()]);
console.log("Two-user tenant isolation checks passed");
