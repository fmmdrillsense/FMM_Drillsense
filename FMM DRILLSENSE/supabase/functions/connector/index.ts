// Generic data-source connector. Fetches one reading from a customer's REST/WITSML/PI/EDR endpoint on the server side
// (browsers cannot call these systems directly because of CORS) and normalises it to DrillSense measurement names.
//
// Request:  { sourceId, endpoint, apiKey?, username?, authType? }   authType: "bearer" | "basic" | "apikey" | "none"
// Response: always HTTP 200 for expected problems: { ok: false, message } so the app can show the real reason.
//           success: { ok: true, data, fields, receivedAt, source }
import { friendlyNetworkError, parsePublicUrl, safeFetch } from "../_shared/safe-url.ts";
import { requireUser } from "../_shared/require-user.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (v: unknown, s = 200) => new Response(JSON.stringify(v), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const MAX_BYTES = 2_000_000;

const aliases: Record<string, string[]> = {
  flowIn: ["flowIn", "flow_in", "flowRateIn", "flow_rate_gpm", "FlowRateIn", "flow"],
  flowOut: ["flowOut", "flow_out", "flowRateOut", "flow_out_gpm", "FlowRateOut"],
  spp: ["spp", "SPP", "standpipePressure", "spp_psi"],
  ecd: ["ecd", "ECD", "ecd_ppg", "equivalentCirculatingDensity"],
  rop: ["rop", "ROP", "rop_ft_hr", "rateOfPenetration"],
  wob: ["wob", "WOB", "wob_klbs", "weightOnBit"],
  rpm: ["rpm", "RPM", "surfaceRPM"],
  torque: ["torque", "Torque", "torque_kft_lbs", "surfaceTorque"],
  pitVol: ["pitVol", "pitVolume", "pit_volume_bbl", "ActivePitVolume"],
  gas: ["gas", "gasUnits", "gas_units", "GasFlowRateOut"],
  hookLoad: ["hookLoad", "hook_load_klbs", "HookLoad"],
  bitDepth: ["bitDepth", "bit_depth_ft", "BitDepth"],
  holeDepth: ["holeDepth", "hole_depth_ft", "TD"],
};

// deno-lint-ignore no-explicit-any
function flatten(value: any, out: Record<string, unknown> = {}) {
  if (!value || typeof value !== "object") return out;
  if (Array.isArray(value)) return flatten(value[value.length - 1] || {}, out);
  for (const [k, v] of Object.entries(value)) {
    if (v && typeof v === "object") flatten(v, out);
    else out[k] = v;
  }
  return out;
}

function xmlFields(text: string) {
  const out: Record<string, unknown> = {};
  for (const m of text.matchAll(/<([A-Za-z][\w.-]*)[^>]*>([^<]+)<\/\1>/g)) {
    const v = Number(m[2]);
    out[m[1]] = Number.isFinite(v) ? v : m[2];
  }
  return out;
}

function findValue(flat: Record<string, unknown>, names: string[]) {
  const lower = new Map(Object.entries(flat).map(([k, v]) => [k.toLowerCase(), v]));
  for (const n of names) {
    const v = lower.get(n.toLowerCase());
    if (v !== undefined && v !== null && v !== "") return Number.isFinite(Number(v)) ? Number(v) : null;
  }
  return null;
}

function normalize(raw: unknown, sourceId: string) {
  const flat = flatten(raw);
  const out: Record<string, unknown> = { time: new Date().toISOString(), source: sourceId, quality: "live" };
  const fields: string[] = [];
  for (const [k, names] of Object.entries(aliases)) {
    const v = findValue(flat, names);
    if (v !== null) { out[k] = v; fields.push(k); }
  }
  if (out.flowIn != null && out.flowOut != null) out.flowDelta = (out.flowOut as number) - (out.flowIn as number);
  return { snapshot: fields.length > 0 ? out : null, fields, seen: Object.keys(flat).slice(0, 14) };
}

/** Builds the Authorization header the source expects. */
function authHeaders(apiKey: string, authType: string, username: string) {
  const headers: Record<string, string> = {};
  if (!apiKey || authType === "none") return headers;
  if (authType === "basic") {
    // Accept "user:password" (we encode it) or a ready-made base64 value.
    const encoded = apiKey.includes(":") ? btoa(unescape(encodeURIComponent(apiKey))) : apiKey.replace(/^Basic\s+/i, "");
    headers.Authorization = `Basic ${encoded}`;
  } else {
    headers.Authorization = /^(Bearer|Basic)\s/i.test(apiKey) ? apiKey : `Bearer ${apiKey}`;
    if (authType === "apikey") headers["X-API-Key"] = apiKey.replace(/^Bearer\s+/i, "");
  }
  if (username) headers["X-Connector-Username"] = username;
  return headers;
}

const httpReason = (status: number) =>
  status === 401 || status === 403 ? "The server rejected the credentials. Check the key or token and that it has read access."
  : status === 404 ? "The server answered, but nothing exists at that address (HTTP 404). Check the endpoint path."
  : status === 429 ? "The server is rate limiting requests (HTTP 429). Try again in a minute."
  : status >= 500 ? `The data server reported an error (HTTP ${status}). Try again shortly or contact its administrator.`
  : `The server answered with HTTP ${status}. Check the address and credentials.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    if (req.method !== "POST") return json({ ok: false, message: "Method not allowed" }, 405);
    const user = await requireUser(req);
    if (!user) return json({ ok: false, message: "Please sign in again to use data sources." }, 401);

    const p = await req.json().catch(() => null);
    if (!p || typeof p !== "object") return json({ ok: false, message: "Invalid request." });
    const sourceId = String(p.sourceId || "custom");
    const apiKey = String(p.apiKey ?? "").trim();
    const username = String(p.username ?? "").trim();
    const authType = String(p.authType || (apiKey ? "bearer" : "none"));
    if (!p.endpoint) return json({ ok: false, message: "Enter the server address (URL) of your data source." });

    let url: URL;
    try {
      url = parsePublicUrl(String(p.endpoint), { requireHttps: Boolean(apiKey) });
    } catch (e) {
      return json({ ok: false, message: (e as Error).message });
    }

    let response: Response;
    try {
      response = await safeFetch(url.toString(), { headers: { Accept: "application/json, application/xml, text/xml, */*", ...authHeaders(apiKey, authType, username) } }, { requireHttps: Boolean(apiKey) });
    } catch (e) {
      return json({ ok: false, message: friendlyNetworkError(e) });
    }
    if (!response.ok) {
      await response.body?.cancel();
      return json({ ok: false, message: httpReason(response.status) });
    }
    const length = Number(response.headers.get("content-length") || 0);
    if (length > MAX_BYTES) return json({ ok: false, message: "The server's response is too large to read as a live reading." });
    const text = await response.text();
    if (text.length > MAX_BYTES) return json({ ok: false, message: "The server's response is too large to read as a live reading." });

    let raw: unknown;
    try { raw = JSON.parse(text); } catch { raw = xmlFields(text); }

    const { snapshot, fields, seen } = normalize(raw, sourceId);
    if (!snapshot) {
      const sample = seen.length ? ` Fields found in the response: ${seen.join(", ")}.` : " The response had no readable fields.";
      return json({ ok: false, message: `Connected, but no drilling measurements were recognised (looked for rop, wob, rpm, spp, flowIn, flowOut, ecd, pitVol, hookLoad, bitDepth...).${sample}` });
    }
    return json({ ok: true, data: snapshot, fields, receivedAt: new Date().toISOString(), source: sourceId });
  } catch (e) {
    console.error("connector error", String((e as Error)?.message ?? e));
    return json({ ok: false, message: friendlyNetworkError(e) });
  }
});
