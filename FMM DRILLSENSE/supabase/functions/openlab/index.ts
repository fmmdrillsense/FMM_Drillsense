// OpenLab proxy edge function — handles auth (custom openlab_api_key OAuth grant)
// and bypasses browser CORS for live.openlab.app.
import { assertPublicHost, friendlyNetworkError, parsePublicUrl, safeFetch } from "../_shared/safe-url.ts";
import { requireUser } from "../_shared/require-user.ts";

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
// OpenLab returns these as boolean query params. Values are SI base units.
const SCALAR_TAGS = [
  "SPP", "DownholePressure", "ChokePressure", "BOPPressure", "PWDPressure", "PWDAnnulusPressure", "MudReturnPressure", "MudReturnPressureDelta",
  "DownholeECD", "AnnulusECD", "PWDECD", "MudDensityIn", "MudDensityOut", "ActivePitDensity",
  "FlowRateIn", "FlowRateOut", "GasFlowRateOut", "ReservoirInflowRate",
  "BitDepth", "TD", "TopOfStringPosition", "TopOfStringVelocity", "BlockPosition", "BlockVelocity",
  "WOB", "InstantaneousROP", "SurfaceRPM", "SurfaceTorque", "HookLoad",
  "ActivePitVolume", "TotalInfluxMass", "LiquidLevel", "StringInSlips", "FluidTemperatureIn", "FluidTemperatureOut", "MudPitTemperature", "ActivePitTemperature", "ChokeOpening",
];
const PROFILE_TAGS = [
  "CuttingsMassFractionTransient", "CuttingsMassFraction", "CuttingsBedHeight", "AnnulusDensity", "DrillstringDensity", "GasVolumeFraction",
  "AnnulusMassRate", "AnnulusMassFlowRate", "DrillstringMassRate", "DrillstringMassFlowRate", "AnnulusFluidVelocity", "DrillstringFluidVelocity",
  "AnnulusPressure", "DrillstringPressure", "AnnulusTemperature", "DrillstringTemperature", "DrillstringTension", "DrillstringTorque",
];
const TAGS = [...new Set([...SCALAR_TAGS, ...PROFILE_TAGS])];
const profileTagSet = new Set(PROFILE_TAGS);
const DEFAULT_BASE_URL = "https://live.openlab.app";
const tokenCache = new Map<string, { token: string; exp: number }>();
async function sha256Hex(value: string) { const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)); return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join(""); }
const cacheKeyFor = async (baseUrl: string, apiKey: string, username: string) => sha256Hex(`${baseUrl}|${username.toLowerCase()}|${apiKey}`);
async function getAccessToken(baseUrl: string, apiKey: string, username: string, forceRefresh = false) {
  const cacheKey = await cacheKeyFor(baseUrl, apiKey, username), cached = tokenCache.get(cacheKey);
  if (!forceRefresh && cached && cached.exp > Date.now() + 30_000) return { ok: true, token: cached.token, cacheKey };
  const body = new URLSearchParams(); body.set("grant_type", "openlab_api_key"); body.set("client_id", "OpenLab"); body.set("key", apiKey); body.set("username", username);
  const resp = await safeFetch(`${baseUrl}/connect/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body.toString() });
  const text = await resp.text(); let data: any = null; try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!resp.ok || !data?.access_token) { const detail = data?.error_description || data?.error; const msg = resp.status === 400 || resp.status === 401 ? `OpenLab rejected the API key or account email${detail ? ` (${detail})` : ""}. Generate a new key in OpenLab under Profile, then use the exact email of that account.` : `OpenLab sign-in failed (HTTP ${resp.status}${detail ? `: ${detail}` : ""}).`; return { ok: false, message: msg, cacheKey }; }
  const exp = Date.now() + (Number(data.expires_in || 3600) * 1000); tokenCache.set(cacheKey, { token: data.access_token, exp }); return { ok: true, token: data.access_token as string, cacheKey };
}
type Ctx = { baseUrl: string; apiKey: string; username: string; token: string; cacheKey: string };
async function olFetch(ctx: Ctx, path: string, init: RequestInit = {}) {
  const call = () => safeFetch(`${ctx.baseUrl}${path}`, { ...init, headers: { Authorization: `Bearer ${ctx.token}`, Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}), ...(init.headers || {}) } });
  let resp = await call();
  if (resp.status === 401) { tokenCache.delete(ctx.cacheKey); const fresh = await getAccessToken(ctx.baseUrl, ctx.apiKey, ctx.username, true); if (fresh.ok) { ctx.token = fresh.token as string; resp = await call(); } }
  const text = await resp.text(); let data: any = null; try { data = JSON.parse(text); } catch { data = text; } return { ok: resp.ok, status: resp.status, data };
}
const numeric = (value: any) => { const n = Number(value); return value !== null && value !== undefined && value !== "" && Number.isFinite(n) ? n : null; };
/** OpenLab results: [{t: tag, s: timestep, v: [{d: depth, v: value}]}]. Keep profile arrays instead of collapsing them to one point. */
function parseResults(data: any): Record<string, any> {
  const out: Record<string, any> = {}; if (!Array.isArray(data)) return out;
  const bestByTag = new Map<string, { s: number; v: any[] }>();
  for (const row of data) { if (!row || typeof row !== "object") continue; const tag = row.t ?? row.Tag ?? row.tag, step = Number(row.s ?? row.Step ?? row.step ?? 0), values = row.v ?? row.Values ?? row.values; if (!tag || !Array.isArray(values)) continue; const prev = bestByTag.get(tag); if (!prev || step >= prev.s) bestByTag.set(tag, { s: step, v: values }); }
  for (const [tag, { v }] of bestByTag.entries()) {
    const points = v.map((point) => ({ depth: numeric(point?.d ?? point?.Depth ?? point?.depth), value: numeric(point?.v ?? point?.Value ?? point?.value) })).filter((point) => point.value !== null);
    if (profileTagSet.has(tag)) {
      out[tag] = { values: points.map((point) => point.value), depths: points.map((point) => point.depth) };
    } else {
      const latest = points.at(-1) ?? points[0]; out[tag] = latest?.value ?? null;
    }
  }
  return out;
}
function pickSimulation(list: any[], preferredId?: string | null) {
  if (preferredId) { const match = list.find((s) => (s?.SimulationID || s?.simulationID) === preferredId); if (match) return match; }
  const sorted = [...list].sort((a, b) => new Date(b?.LastUpdatedDate || b?.CreationDate || 0).getTime() - new Date(a?.LastUpdatedDate || a?.CreationDate || 0).getTime());
  return sorted.find((s) => s?.Status === "Running") || sorted.find((s) => s?.Status === "Created") || sorted[0];
}
async function fetchSimulations(ctx: Ctx) { const sims = await olFetch(ctx, "/simulations"); return Array.isArray(sims.data) ? sims.data : []; }
async function snapshotFor(ctx: Ctx, simId: string) {
  const ts = await olFetch(ctx, `/simulations/${simId}/timestep`), lastStep = typeof ts.data === "number" ? ts.data : (ts.data?.TimeStep ?? ts.data?.timeStep ?? ts.data?.timestep ?? null);
  if (lastStep == null || Number(lastStep) <= 0) return { ok: false, reason: "no_steps", message: "Simulation has no time steps yet. Start or resume the simulation in OpenLab.", simulationId: simId, timestep: lastStep };
  const params = new URLSearchParams(); params.set("timeStepFrom", String(Math.max(1, Number(lastStep) - 1))); params.set("timeStepTo", String(lastStep)); params.set("filterDepth", "true");
  for (const tag of TAGS) params.set(tag, "true");
  const res = await olFetch(ctx, `/simulations/${simId}.json/results?${params.toString()}`);
  if (!res.ok) return { ok: false, reason: "results_error", message: `OpenLab results request failed (HTTP ${res.status}).`, simulationId: simId, timestep: lastStep, raw: typeof res.data === "string" ? res.data.slice(0, 400) : res.data };
  const values = parseResults(res.data);
  const channels = TAGS.map((tag) => ({ name: tag, value: values[tag] ?? null, ...(profileTagSet.has(tag) && values[tag] ? { depths: values[tag].depths } : {}) }));
  const hasAny = channels.some((channel) => {
    const value = channel.value;
    return typeof value === "number" && Number.isFinite(value) || Array.isArray(value?.values) && value.values.some((item: unknown) => typeof item === "number" && Number.isFinite(item));
  });
  return { ok: hasAny, reason: hasAny ? undefined : "no_channels", message: hasAny ? undefined : "OpenLab returned no numeric values for the requested drilling channels. Check that this simulation publishes results for these tags.", simulationId: simId, timestep: lastStep, data: channels };
}
async function currentStep(ctx: Ctx, simId: string): Promise<number> { const ts = await olFetch(ctx, `/simulations/${simId}/timestep`); const value = typeof ts.data === "number" ? ts.data : (ts.data?.TimeStep ?? ts.data?.timeStep ?? ts.data?.timestep ?? 0); return Number(value) || 0; }
const flattenKeys = (value: any, out: Record<string, unknown> = {}) => { if (value && typeof value === "object" && !Array.isArray(value)) for (const [key, nested] of Object.entries(value)) { out[key.toLowerCase()] = nested; flattenKeys(nested, out); } return out; };
function compareReadback(sent: Record<string, unknown>, last: any): "confirmed" | "different" | "unavailable" {
  let data = last?.Data ?? last?.data ?? last; if (typeof data === "string") { try { data = JSON.parse(data); } catch { return "unavailable"; } } if (!data || typeof data !== "object") return "unavailable";
  const flat = flattenKeys(data); let seen = 0;
  for (const [key, want] of Object.entries(sent)) { const got = flat[key.toLowerCase()]; if (got === undefined) continue; seen++; if (typeof want === "number" && typeof got === "number") { if (Math.abs(want - got) > 1e-6 * Math.max(1, Math.abs(want))) return "different"; } else if (got !== want) return "different"; }
  return seen === 0 ? "unavailable" : "confirmed";
}
const STEP_LEADS = [3, 10, 30];
async function sendSetpoints(ctx: Ctx, payload: any) {
  const simulationId = payload.simulationId, data = payload.data ?? {};
  if ((!data || typeof data !== "object" || Array.isArray(data) || Object.keys(data).length === 0) && !payload.shouldPause && !payload.shouldComplete) return { ok: false, message: "Nothing to send. Change at least one setpoint first." };
  const requestedStep = Number(payload.timeStep ?? 0); let last: { status: number; body: unknown } | null = null, step = 0;
  for (let attempt = 0; attempt < STEP_LEADS.length; attempt++) {
    const lastStep = await currentStep(ctx, simulationId); step = Math.max(requestedStep, lastStep + STEP_LEADS[attempt]);
    const single = { TimeStep: step, Data: data, ShouldPause: !!payload.shouldPause, ShouldComplete: !!payload.shouldComplete };
    const attempts: Array<[string, unknown]> = [[`/simulations/${simulationId}/setpoints`, [single]], [`/simulations/${simulationId}.json/setpoints`, [single]], [`/simulations/${simulationId}/setpoints`, single]];
    let staleStep = false;
    for (const [path, body] of attempts) {
      const result = await olFetch(ctx, path, { method: "POST", body: JSON.stringify(body) });
      if (result.ok) { const readback = await olFetch(ctx, `/simulations/${simulationId}.json/setpoints/last`), check = readback.ok ? compareReadback(data, readback.data) : "unavailable"; return { ok: true, status: result.status, appliedStep: step, readback: check, sent: single, data: result.data, message: check === "confirmed" ? `Applied at simulation step ${step} and confirmed by OpenLab.` : check === "different" ? `Accepted for step ${step}. OpenLab has not shown the new values yet; they take effect when that step runs.` : `Accepted by OpenLab for step ${step}. OpenLab did not return a read-back to confirm.` }; }
      const detail = typeof result.data === "string" ? result.data.slice(0, 300) : JSON.stringify(result.data ?? "").slice(0, 300); last = { status: result.status, body: detail };
      if ([401, 403, 404].includes(result.status)) break;
      if (/step|time/i.test(detail) && [400, 409, 422].includes(result.status)) { staleStep = true; break; }
      if (![400, 415, 422].includes(result.status)) break;
    }
    if (!staleStep) break;
  }
  const status = last?.status ?? 0, why = status === 401 || status === 403 ? "OpenLab refused the request. Your API key may have expired; reconnect with a fresh key." : status === 404 ? "OpenLab could not find this simulation. It may have been deleted; refresh the simulation list." : status === 409 ? "The simulation is not accepting changes right now (it may be paused or finished). Resume it in OpenLab and try again." : `OpenLab rejected the change (HTTP ${status}). ${last?.body ?? ""}`.trim();
  return { ok: false, status, message: why, sent: { TimeStep: step, Data: data } };
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  try {
    if (req.method !== "POST") return json({ ok: false, message: "Method not allowed" }, 405);
    const user = await requireUser(req); if (!user) return json({ ok: false, message: "Please sign in again to use data sources." }, 401);
    const payload = await req.json().catch(() => null); if (!payload || typeof payload !== "object") return json({ ok: false, message: "Invalid request." });
    const { action, simulationId } = payload, apiKey = String(payload.apiKey ?? "").trim(), username = String(payload.username ?? "").trim();
    if (!apiKey) return json({ ok: false, message: "Enter your OpenLab API key." }); if (!username) return json({ ok: false, message: "Enter the email address of your OpenLab account." });
    let baseUrl: string;
    try { const parsed = parsePublicUrl(String(payload.baseUrl || "").trim() || DEFAULT_BASE_URL, { requireHttps: true }); await assertPublicHost(parsed); baseUrl = parsed.origin; }
    catch (e) { return json({ ok: false, message: (e as Error).message }); }
    const auth = await getAccessToken(baseUrl, apiKey, username); if (!auth.ok) return json({ ok: false, message: auth.message });
    const ctx: Ctx = { baseUrl, apiKey, username, token: auth.token as string, cacheKey: auth.cacheKey };
    const simplify = (list: any[]) => list.map((sim: any) => ({ id: sim?.SimulationID, name: sim?.Name, status: sim?.Status, currentStep: sim?.CurrentStep, configurationName: sim?.ConfigurationName, lastUpdated: sim?.LastUpdatedDate }));
    if (action === "test") {
      const who = await olFetch(ctx, "/users/whoami"); if (!who.ok) return json({ ok: false, message: `OpenLab did not accept the sign-in (HTTP ${who.status}). Check the API key and account email.` });
      const simple = simplify(await fetchSimulations(ctx)), running = simple.some((sim) => ["running", "created"].includes(String(sim.status).toLowerCase()));
      const msg = simple.length === 0 ? "Connected, but no simulations exist on this account. Create one at live.openlab.app first." : `Connected as ${who.data?.Email || who.data?.email || username}. Found ${simple.length} simulation(s)${running ? "" : " (none currently Running)"}.`;
      return json({ ok: true, message: msg, simCount: simple.length, simRunning: running, simulations: simple });
    }
    if (action === "simulations") return json({ ok: true, simulations: simplify(await fetchSimulations(ctx)) });
    if (action === "snapshot") {
      let simId = simulationId;
      if (!simId) { const list = await fetchSimulations(ctx); if (list.length === 0) return json({ ok: false, reason: "no_simulations", message: "No simulations are available for this account." }); simId = pickSimulation(list)?.SimulationID; }
      if (!simId) return json({ ok: false, reason: "no_simulation_id", message: "Could not determine a simulation ID." });
      return json(await snapshotFor(ctx, simId));
    }
    if (action === "lastSetpoints") { if (!simulationId) return json({ ok: false, message: "Choose a simulation first." }); const result = await olFetch(ctx, `/simulations/${simulationId}.json/setpoints/last`); return json({ ok: result.ok, status: result.status, data: result.data }); }
    if (action === "setpoints") { if (!simulationId) return json({ ok: false, message: "Choose a simulation first." }); return json(await sendSetpoints(ctx, payload)); }
    return json({ ok: false, message: `Unknown action: ${action}` });
  } catch (e) { console.error("openlab function error", String((e as Error)?.message ?? e)); return json({ ok: false, message: friendlyNetworkError(e) }); }
});