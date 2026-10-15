// OpenLab proxy edge function — handles auth (custom openlab_api_key OAuth grant)
// and bypasses browser CORS for live.openlab.app.
//
// Actions:
//   { action: "test",        apiKey, username, baseUrl }
//   { action: "simulations", apiKey, username, baseUrl }
//   { action: "snapshot",    apiKey, username, baseUrl, simulationId? }
//   { action: "setpoints",   apiKey, username, baseUrl, simulationId, data: {...}, shouldPause?, shouldComplete? }
//   { action: "lastSetpoints", apiKey, username, baseUrl, simulationId }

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

const tokenCache = new Map<string, { token: string; exp: number }>();

async function getAccessToken(baseUrl: string, apiKey: string, username: string) {
  const cacheKey = `${apiKey}:${username}`;
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.exp > Date.now() + 30_000) return { ok: true, token: cached.token };

  const body = new URLSearchParams();
  body.set("grant_type", "openlab_api_key");
  body.set("client_id", "OpenLab");
  body.set("key", apiKey);
  body.set("username", username);

  const resp = await fetch(`${baseUrl.replace(/\/+$/, "")}/connect/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const text = await resp.text();
  let data: any = null;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!resp.ok || !data?.access_token) {
    const msg = data?.error_description || data?.error || `OpenLab auth failed (HTTP ${resp.status})`;
    return { ok: false, message: msg };
  }
  const exp = Date.now() + (Number(data.expires_in || 3600) * 1000);
  tokenCache.set(cacheKey, { token: data.access_token, exp });
  return { ok: true, token: data.access_token as string };
}

async function olFetch(baseUrl: string, path: string, token: string, init: RequestInit = {}) {
  const resp = await fetch(`${baseUrl.replace(/\/+$/, "")}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
  });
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

async function fetchSimulations(baseUrl: string, token: string) {
  const sims = await olFetch(baseUrl, "/simulations", token);
  return Array.isArray(sims.data) ? sims.data : [];
}

async function snapshotFor(baseUrl: string, token: string, simId: string) {
  const ts = await olFetch(baseUrl, `/simulations/${simId}/timestep`, token);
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
  const res = await olFetch(baseUrl, `/simulations/${simId}.json/results?${params.toString()}`, token);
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const payload = await req.json();
    const { action, apiKey, username, baseUrl = "https://live.openlab.app", simulationId } = payload;
    if (!apiKey) return json({ ok: false, message: "Missing API key" }, 400);
    if (!username) return json({ ok: false, message: "Missing OpenLab account email" }, 400);

    const auth = await getAccessToken(baseUrl, apiKey, username);
    if (!auth.ok) return json({ ok: false, message: auth.message });
    const token = auth.token!;

    if (action === "test") {
      const who = await olFetch(baseUrl, "/users/whoami", token);
      if (!who.ok) return json({ ok: false, message: `OpenLab /users/whoami HTTP ${who.status}` });
      const list = await fetchSimulations(baseUrl, token);
      const simple = list.map((s: any) => ({
        id: s?.SimulationID,
        name: s?.Name,
        status: s?.Status,
        currentStep: s?.CurrentStep,
        configurationName: s?.ConfigurationName,
        lastUpdated: s?.LastUpdatedDate,
      }));
      const hasAny = simple.length > 0;
      const running = simple.some((s) => s.status === "Running" || s.status === "Created");
      const msg = !hasAny
        ? "Connected, but no simulations exist on this account. Create one at live.openlab.app first."
        : `Connected as ${who.data?.Email || who.data?.email || username} — found ${simple.length} simulation(s)${running ? "" : " (none currently Running)"}.`;
      return json({ ok: true, message: msg, simCount: simple.length, simRunning: hasAny, simulations: simple });
    }

    if (action === "simulations") {
      const list = await fetchSimulations(baseUrl, token);
      const simple = list.map((s: any) => ({
        id: s?.SimulationID,
        name: s?.Name,
        status: s?.Status,
        currentStep: s?.CurrentStep,
        configurationName: s?.ConfigurationName,
        lastUpdated: s?.LastUpdatedDate,
      }));
      return json({ ok: true, simulations: simple });
    }

    if (action === "snapshot") {
      let simId = simulationId;
      if (!simId) {
        const list = await fetchSimulations(baseUrl, token);
        if (list.length === 0) return json({ ok: false, message: "No simulations available for this account" });
        simId = pickSimulation(list)?.SimulationID;
      }
      if (!simId) return json({ ok: false, message: "Could not determine a simulation ID" });
      const snap = await snapshotFor(baseUrl, token, simId);
      return json(snap);
    }

    if (action === "lastSetpoints") {
      if (!simulationId) return json({ ok: false, message: "simulationId required" }, 400);
      const r = await olFetch(baseUrl, `/simulations/${simulationId}.json/setpoints/last`, token);
      return json({ ok: r.ok, status: r.status, data: r.data });
    }

    if (action === "setpoints") {
      if (!simulationId) return json({ ok: false, message: "simulationId required" }, 400);
      const data = payload.data ?? {};
      const ts = await olFetch(baseUrl, `/simulations/${simulationId}/timestep`, token);
      const lastStep = typeof ts.data === "number" ? ts.data
        : (ts.data?.TimeStep ?? ts.data?.timeStep ?? ts.data?.timestep ?? 0);
      const requestedStep = Number(payload.timeStep ?? 0);
      const nextStep = requestedStep > Number(lastStep || 0) ? requestedStep : Number(lastStep || 0) + 1;

      // Match the official OpenLab Python client: POST an array of setpoint models,
      // keep Data as a JSON object (not a string), and step the next time step.
      const single = {
        TimeStep: nextStep,
        Data: data,
        ShouldPause: !!payload.shouldPause,
        ShouldComplete: !!payload.shouldComplete,
      };

      const path = `/simulations/${simulationId}/setpoints`;
      let r = await olFetch(baseUrl, path, token, {
        method: "POST", body: JSON.stringify([single]),
      });

      // Fallbacks for deployments that require .json or single-object body.
      if (!r.ok && (r.status === 415 || r.status === 422 || r.status === 400)) {
        r = await olFetch(baseUrl, `/simulations/${simulationId}.json/setpoints`, token, {
          method: "POST", body: JSON.stringify([single]),
        });
      }
      if (!r.ok && (r.status === 415 || r.status === 422 || r.status === 400)) {
        r = await olFetch(baseUrl, `/simulations/${simulationId}/setpoints`, token, {
          method: "POST", body: JSON.stringify(single),
        });
      }

      const raw = typeof r.data === "string" ? r.data.slice(0, 400) : r.data;
      return json({
        ok: r.ok,
        status: r.status,
        message: r.ok
          ? `Setpoints accepted by OpenLab for step ${nextStep}`
          : `OpenLab rejected setpoints (HTTP ${r.status}) — ${typeof raw === "string" ? raw : JSON.stringify(raw)}`,
        sent: single,
        data: r.data,
      });
    }

    return json({ ok: false, message: `Unknown action: ${action}` });
  } catch (e) {
    return json({ ok: false, message: String((e as Error)?.message ?? e) }, 500);
  }
});
