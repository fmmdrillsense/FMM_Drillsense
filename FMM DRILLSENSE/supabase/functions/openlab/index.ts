// OpenLab proxy edge function — handles auth (custom openlab_api_key OAuth grant)
// and bypasses browser CORS for live.openlab.app.
//
// Actions:
//   { action: "test",        apiKey, username, baseUrl }
//   { action: "simulations", apiKey, username, baseUrl }
//   { action: "snapshot",    apiKey, username, baseUrl, simulationId? }
//   { action: "setpoints",   apiKey, username, baseUrl, simulationId, data: {...}, shouldPause?, shouldComplete? }
//   { action: "lastSetpoints", apiKey, username, baseUrl, simulationId }

import { assertPublicHost, friendlyNetworkError, parsePublicUrl, safeFetch } from "../_shared/safe-url.ts";
import { requireUser } from "../_shared/require-user.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Tags we request from /results. OpenLab returns these as boolean query params.
// All values returned in SI base units (Pa, m, m^3, m^3/s, m/s, kg/m^3, N, Nm, K, rev/min, fraction).
const TAGS = [
  // Pressure (Pa)
  "SPP", "DownholePressure", "ChokePressure", "BOPPressure",
  "PWDPressure", "PWDAnnulusPressure",
  "MudReturnPressure", "MudReturnPressureDelta",
  // ECD / density (kg/m^3)
  "DownholeECD", "AnnulusECD", "PWDECD",
  "MudDensityIn", "MudDensityOut", "ActivePitDensity",
  // Flow (m^3/s)
  "FlowRateIn", "FlowRateOut", "GasFlowRateOut", "ReservoirInflowRate",
  // Depth / position (m), velocity (m/s)
  "BitDepth", "TD", "TopOfStringPosition", "TopOfStringVelocity",
  "BlockPosition", "BlockVelocity",
  // Drilling mechanics
  "WOB", "InstantaneousROP", "SurfaceRPM", "SurfaceTorque", "HookLoad",
  // Volumes (m^3) + state
  "ActivePitVolume", "TotalInfluxMass", "LiquidLevel", "StringInSlips",
  // Temperature (K)
  "FluidTemperatureIn", "FluidTemperatureOut", "MudPitTemperature",
  // Control
  "ChokeOpening",
];

const DEFAULT_BASE_URL = "https://live.openlab.app";
const tokenCache = new Map<string, { token: string; exp: number }>();

async function sha256Hex(value: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Cache key includes the server address, so changing the OpenLab URL never reuses a token from another server.
const cacheKeyFor = async (baseUrl: string, apiKey: string, username: string) => sha256Hex(`${baseUrl}|${username.toLowerCase()}|${apiKey}`);

async function getAccessToken(baseUrl: string, apiKey: string, username: string, forceRefresh = false) {
  const cacheKey = await cacheKeyFor(baseUrl, apiKey, username);
  const cached = tokenCache.get(cacheKey);
  if (!forceRefresh && cached && cached.exp > Date.now() + 30_000) return { ok: true, token: cached.token, cacheKey };

  const body = new URLSearchParams();
  body.set("grant_type", "openlab_api_key");
  body.set("client_id", "OpenLab");
  body.set("key", apiKey);
  body.set("username", username);

  const resp = await safeFetch(`${baseUrl}/connect/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const text = await resp.text();
  let data: any = null;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!resp.ok || !data?.access_token) {
    const detail = data?.error_description || data?.error;
    const msg = resp.status === 400 || resp.status === 401
      ? `OpenLab rejected the API key or account email${detail ? ` (${detail})` : ""}. Generate a new key in OpenLab under Profile, then use the exact email of that account.`
      : `OpenLab sign-in failed (HTTP ${resp.status}${detail ? `: ${detail}` : ""}).`;
    return { ok: false, message: msg, cacheKey };
  }
  const exp = Date.now() + (Number(data.expires_in || 3600) * 1000);
  tokenCache.set(cacheKey, { token: data.access_token, exp });
  return { ok: true, token: data.access_token as string, cacheKey };
}

type Ctx = { baseUrl: string; apiKey: string; username: string; token: string; cacheKey: string };

async function olFetch(ctx: Ctx, path: string, init: RequestInit = {}) {
  const call = () => safeFetch(`${ctx.baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${ctx.token}`,
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
  });
  let resp = await call();
  // The token can be revoked or expire early. Get a fresh one once and retry instead of failing until the cache runs out.
  if (resp.status === 401) {
    tokenCache.delete(ctx.cacheKey);
    const fresh = await getAccessToken(ctx.baseUrl, ctx.apiKey, ctx.username, true);
    if (fresh.ok) {
      ctx.token = fresh.token as string;
      resp = await call();
    }
  }
  const text = await resp.text();
  let data: any = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { ok: resp.ok, status: resp.status, data };
}

/**
 * Parse OpenLab /results response.
 * Shape: [{ t: "TagName", s: stepNumber, v: [{ d: depth_or_NaN, v: numericValue }] }]
 */
function parseResults(data: any): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  if (!Array.isArray(data)) return out;
  const bestByTag = new Map<string, { s: number; v: any[] }>();
  for (const row of data) {
    if (!row || typeof row !== "object") continue;
    const tag = row.t ?? row.Tag ?? row.tag;
    const step = Number(row.s ?? row.Step ?? row.step ?? 0);
    const values = row.v ?? row.Values ?? row.values;
    if (!tag || !Array.isArray(values)) continue;
    const prev = bestByTag.get(tag);
    if (!prev || step >= prev.s) bestByTag.set(tag, { s: step, v: values });
  }
  for (const [tag, { v }] of bestByTag.entries()) {
    const sample = v[v.length - 1] ?? v[0];
    const value = sample?.v ?? sample?.Value ?? sample?.value;
    out[tag] = typeof value === "number" && Number.isFinite(value) ? value : null;
  }
  return out;
}

function pickSimulation(list: any[], preferredId?: string | null) {
  if (preferredId) {
    const m = list.find((s) => (s?.SimulationID || s?.simulationID) === preferredId);
    if (m) return m;
  }
  // Prefer Running, then Created, then most recent by LastUpdatedDate / CreationDate
  const sorted = [...list].sort((a, b) => {
    const ad = new Date(a?.LastUpdatedDate || a?.CreationDate || 0).getTime();
    const bd = new Date(b?.LastUpdatedDate || b?.CreationDate || 0).getTime();
    return bd - ad;
  });
  return sorted.find((s) => s?.Status === "Running")
      || sorted.find((s) => s?.Status === "Created")
      || sorted[0];
}

async function fetchSimulations(ctx: Ctx) {
  const sims = await olFetch(ctx, "/simulations");
  return Array.isArray(sims.data) ? sims.data : [];
}

async function snapshotFor(ctx: Ctx, simId: string) {
  const ts = await olFetch(ctx, `/simulations/${simId}/timestep`);
  const lastStep = typeof ts.data === "number" ? ts.data
    : (ts.data?.TimeStep ?? ts.data?.timeStep ?? ts.data?.timestep ?? null);

  if (lastStep == null || Number(lastStep) <= 0) {
    return { ok: false, message: "Simulation has no time steps yet — start (or resume) the simulation in OpenLab", simulationId: simId, timestep: lastStep };
  }

  const fromStep = Math.max(1, Number(lastStep) - 1);
  const params = new URLSearchParams();
  params.set("timeStepFrom", String(fromStep));
  params.set("timeStepTo", String(lastStep));
  params.set("filterDepth", "true");
  for (const t of TAGS) params.set(t, "true");

  // IMPORTANT: results endpoint requires path-based format (.json). Without it → 404.
  const res = await olFetch(ctx, `/simulations/${simId}.json/results?${params.toString()}`);
  if (!res.ok) {
    return { ok: false, message: `OpenLab results HTTP ${res.status}`, simulationId: simId, timestep: lastStep, raw: typeof res.data === "string" ? res.data.slice(0, 400) : res.data };
  }

  const values = parseResults(res.data);
  const channels = TAGS.map((tag) => ({ name: tag, value: values[tag] ?? null }));
  const hasAny = channels.some((c) => c.value != null);

  return {
    ok: hasAny,
    message: hasAny ? undefined : "Results endpoint returned no numeric values for requested tags",
    simulationId: simId,
    timestep: lastStep,
    data: channels,
  };
}

/** Reads the simulation's current time step (OpenLab returns a bare number or an object). */
async function currentStep(ctx: Ctx, simId: string): Promise<number> {
  const ts = await olFetch(ctx, `/simulations/${simId}/timestep`);
  const value = typeof ts.data === "number" ? ts.data : (ts.data?.TimeStep ?? ts.data?.timeStep ?? ts.data?.timestep ?? 0);
  return Number(value) || 0;
}

const flattenKeys = (value: any, out: Record<string, unknown> = {}) => {
  if (value && typeof value === "object" && !Array.isArray(value)) for (const [k, v] of Object.entries(value)) { out[k.toLowerCase()] = v; flattenKeys(v, out); }
  return out;
};

/** Compares what we sent with what OpenLab reports as the last setpoints. */
function compareReadback(sent: Record<string, unknown>, last: any): "confirmed" | "different" | "unavailable" {
  let data = last?.Data ?? last?.data ?? last;
  if (typeof data === "string") { try { data = JSON.parse(data); } catch { return "unavailable"; } }
  if (!data || typeof data !== "object") return "unavailable";
  const flat = flattenKeys(data);
  let seen = 0;
  for (const [key, want] of Object.entries(sent)) {
    const got = flat[key.toLowerCase()];
    if (got === undefined) continue;
    seen++;
    if (typeof want === "number" && typeof got === "number") {
      if (Math.abs(want - got) > 1e-6 * Math.max(1, Math.abs(want))) return "different";
    } else if (got !== want) return "different";
  }
  return seen === 0 ? "unavailable" : "confirmed";
}

// Time steps ahead of the simulation's current step to schedule a change. A running simulation moves on while
// the request is in flight, so asking for "the next step" is often already in the past and gets rejected.
const STEP_LEADS = [3, 10, 30];

async function sendSetpoints(ctx: Ctx, payload: any) {
  const simulationId = payload.simulationId;
  const data = payload.data ?? {};
  if (!data || typeof data !== "object" || Array.isArray(data) || Object.keys(data).length === 0) {
    if (!payload.shouldPause && !payload.shouldComplete) return { ok: false, message: "Nothing to send. Change at least one setpoint first." };
  }
  const requestedStep = Number(payload.timeStep ?? 0);
  let last: { status: number; body: unknown } | null = null;
  let step = 0;

  for (let attempt = 0; attempt < STEP_LEADS.length; attempt++) {
    const lastStep = await currentStep(ctx, simulationId);
    step = Math.max(requestedStep, lastStep + STEP_LEADS[attempt]);
    const single = { TimeStep: step, Data: data, ShouldPause: !!payload.shouldPause, ShouldComplete: !!payload.shouldComplete };

    // Same request shape as the official OpenLab Python client: an array of setpoint models.
    const attempts: Array<[string, unknown]> = [
      [`/simulations/${simulationId}/setpoints`, [single]],
      [`/simulations/${simulationId}.json/setpoints`, [single]],
      [`/simulations/${simulationId}/setpoints`, single],
    ];
    let staleStep = false;
    for (const [path, body] of attempts) {
      const r = await olFetch(ctx, path, { method: "POST", body: JSON.stringify(body) });
      if (r.ok) {
        const readback = await olFetch(ctx, `/simulations/${simulationId}.json/setpoints/last`);
        const check = readback.ok ? compareReadback(data, readback.data) : "unavailable";
        return {
          ok: true, status: r.status, appliedStep: step, readback: check, sent: single, data: r.data,
          message: check === "confirmed"
            ? `Applied at simulation step ${step} and confirmed by OpenLab.`
            : check === "different"
              ? `Accepted for step ${step}. OpenLab has not shown the new values yet; they take effect when that step runs.`
              : `Accepted by OpenLab for step ${step}. OpenLab did not return a read-back to confirm.`,
        };
      }
      const detail = typeof r.data === "string" ? r.data.slice(0, 300) : JSON.stringify(r.data ?? "").slice(0, 300);
      last = { status: r.status, body: detail };
      if (r.status === 401 || r.status === 403 || r.status === 404) break;
      // 400/409/422 that mention the step mean we were too late: wait for the next attempt with a bigger lead.
      if (/step|time/i.test(detail) && [400, 409, 422].includes(r.status)) { staleStep = true; break; }
      if (![400, 415, 422].includes(r.status)) break; // other server errors: no point trying another body shape
    }
    if (!staleStep) break;
  }

  const status = last?.status ?? 0;
  const why = status === 401 || status === 403 ? "OpenLab refused the request. Your API key may have expired; reconnect with a fresh key."
    : status === 404 ? "OpenLab could not find this simulation. It may have been deleted; refresh the simulation list."
    : status === 409 ? "The simulation is not accepting changes right now (it may be paused or finished). Resume it in OpenLab and try again."
    : `OpenLab rejected the change (HTTP ${status}). ${last?.body ?? ""}`.trim();
  return { ok: false, status, message: why, sent: { TimeStep: step, Data: data } };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // Expected problems come back as HTTP 200 with ok:false so the app can show the real message.
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    if (req.method !== "POST") return json({ ok: false, message: "Method not allowed" }, 405);
    const user = await requireUser(req);
    if (!user) return json({ ok: false, message: "Please sign in again to use data sources." }, 401);

    const payload = await req.json().catch(() => null);
    if (!payload || typeof payload !== "object") return json({ ok: false, message: "Invalid request." });
    const { action, simulationId } = payload;
    const apiKey = String(payload.apiKey ?? "").trim();
    const username = String(payload.username ?? "").trim();
    if (!apiKey) return json({ ok: false, message: "Enter your OpenLab API key." });
    if (!username) return json({ ok: false, message: "Enter the email address of your OpenLab account." });

    let baseUrl: string;
    try {
      const parsed = parsePublicUrl(String(payload.baseUrl || "").trim() || DEFAULT_BASE_URL, { requireHttps: true });
      await assertPublicHost(parsed);
      baseUrl = parsed.origin;
    } catch (e) {
      return json({ ok: false, message: (e as Error).message });
    }

    const auth = await getAccessToken(baseUrl, apiKey, username);
    if (!auth.ok) return json({ ok: false, message: auth.message });
    const ctx: Ctx = { baseUrl, apiKey, username, token: auth.token as string, cacheKey: auth.cacheKey };

    const simplify = (list: any[]) => list.map((s: any) => ({
      id: s?.SimulationID, name: s?.Name, status: s?.Status, currentStep: s?.CurrentStep,
      configurationName: s?.ConfigurationName, lastUpdated: s?.LastUpdatedDate,
    }));

    if (action === "test") {
      const who = await olFetch(ctx, "/users/whoami");
      if (!who.ok) return json({ ok: false, message: `OpenLab did not accept the sign-in (HTTP ${who.status}). Check the API key and account email.` });
      const simple = simplify(await fetchSimulations(ctx));
      const running = simple.some((s) => s.status === "Running" || s.status === "Created");
      const msg = simple.length === 0
        ? "Connected, but no simulations exist on this account. Create one at live.openlab.app first."
        : `Connected as ${who.data?.Email || who.data?.email || username}. Found ${simple.length} simulation(s)${running ? "" : " (none currently Running)"}.`;
      return json({ ok: true, message: msg, simCount: simple.length, simRunning: simple.length > 0, simulations: simple });
    }

    if (action === "simulations") {
      return json({ ok: true, simulations: simplify(await fetchSimulations(ctx)) });
    }

    if (action === "snapshot") {
      let simId = simulationId;
      if (!simId) {
        const list = await fetchSimulations(ctx);
        if (list.length === 0) return json({ ok: false, message: "No simulations available for this account" });
        simId = pickSimulation(list)?.SimulationID;
      }
      if (!simId) return json({ ok: false, message: "Could not determine a simulation ID" });
      return json(await snapshotFor(ctx, simId));
    }

    if (action === "lastSetpoints") {
      if (!simulationId) return json({ ok: false, message: "Choose a simulation first." });
      const r = await olFetch(ctx, `/simulations/${simulationId}.json/setpoints/last`);
      return json({ ok: r.ok, status: r.status, data: r.data });
    }

    if (action === "setpoints") {
      if (!simulationId) return json({ ok: false, message: "Choose a simulation first." });
      return json(await sendSetpoints(ctx, payload));
    }

    return json({ ok: false, message: `Unknown action: ${action}` });
  } catch (e) {
    console.error("openlab function error", String((e as Error)?.message ?? e));
    return json({ ok: false, message: friendlyNetworkError(e) });
  }
});
