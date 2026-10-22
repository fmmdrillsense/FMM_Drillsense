import { invokeFunction } from "@/lib/functionsClient";

const BACKEND_FN = "openlab";
const DEFAULT_URL = "https://live.openlab.app";

const invoke = (body) => invokeFunction(BACKEND_FN, body);
const url = (value) => (value && String(value).trim()) || DEFAULT_URL;

export const testOpenLabConnection = (apiKey, username, baseUrl = DEFAULT_URL) => invoke({ action: "test", apiKey, username, baseUrl: url(baseUrl) });
export const listSimulations = (apiKey, username, baseUrl = DEFAULT_URL) => invoke({ action: "simulations", apiKey, username, baseUrl: url(baseUrl) });
export const fetchSnapshot = (apiKey, username, baseUrl = DEFAULT_URL, simulationId = null) => invoke({ action: "snapshot", apiKey, username, baseUrl: url(baseUrl), ...(simulationId ? { simulationId } : {}) });
export const fetchLastSetpoints = (apiKey, username, simulationId, baseUrl = DEFAULT_URL) => invoke({ action: "lastSetpoints", apiKey, username, baseUrl: url(baseUrl), simulationId });
export const pushSetpoints = (apiKey, username, simulationId, data, opts = {}, baseUrl = DEFAULT_URL) => invoke({ action: "setpoints", apiKey, username, baseUrl: url(baseUrl), simulationId, data, shouldPause: opts.shouldPause ?? false, shouldComplete: opts.shouldComplete ?? false, timeStep: opts.timeStep ?? 0 });
