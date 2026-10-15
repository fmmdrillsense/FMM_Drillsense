const db = globalThis.__B44_DB__ || { functions: { invoke: async () => ({ ok: false, message: "Backend not ready" }) } };

/**
 * OpenLab API client — all requests go through the `openlab` edge function.
 * The browser never calls OpenLab directly (no CORS issues).
 */

const BACKEND_FN = "openlab";
const DEFAULT_URL = "https://live.openlab.app";

export async function testOpenLabConnection(apiKey, username, baseUrl = DEFAULT_URL) {
  return await db.functions.invoke(BACKEND_FN, { action: "test", apiKey, username, baseUrl });
}

export async function listSimulations(apiKey, username, baseUrl = DEFAULT_URL) {
  return await db.functions.invoke(BACKEND_FN, { action: "simulations", apiKey, username, baseUrl });
}

export async function fetchSnapshot(apiKey, username, baseUrl = DEFAULT_URL, simulationId = null) {
  return await db.functions.invoke(BACKEND_FN, {
    action: "snapshot", apiKey, username, baseUrl,
    ...(simulationId ? { simulationId } : {}),
  });
}

/**
 * Push a setpoint change to a running OpenLab simulation.
 * `data` is an object of OpenLab setpoint keys → numeric values, e.g.:
 *   { FlowRateIn: 2000, TopOfStringVelocity: 0.5, SurfaceRPM: 120, ChokeOpening: 1 }
 */
export async function pushSetpoints(apiKey, username, simulationId, data, opts = {}, baseUrl = DEFAULT_URL) {
  return await db.functions.invoke(BACKEND_FN, {
    action: "setpoints", apiKey, username, baseUrl, simulationId, data,
    shouldPause: opts.shouldPause ?? false,
    shouldComplete: opts.shouldComplete ?? false,
    timeStep: opts.timeStep ?? 0,
  });
}

export async function getLastSetpoints(apiKey, username, simulationId, baseUrl = DEFAULT_URL) {
  return await db.functions.invoke(BACKEND_FN, {
    action: "lastSetpoints", apiKey, username, baseUrl, simulationId,
  });
}
