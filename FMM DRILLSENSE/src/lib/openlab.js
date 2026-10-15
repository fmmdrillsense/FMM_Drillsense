import { supabase } from "@/integrations/supabase/client";

const BACKEND_FN = "openlab";
const DEFAULT_URL = "https://live.openlab.app";

async function invoke(body) {
  const { data, error } = await supabase.functions.invoke(BACKEND_FN, { body });
  if (error) throw error;
  return data;
}

export const testOpenLabConnection = (apiKey, username, baseUrl = DEFAULT_URL) => invoke({ action: "test", apiKey, username, baseUrl });
export const listSimulations = (apiKey, username, baseUrl = DEFAULT_URL) => invoke({ action: "simulations", apiKey, username, baseUrl });
export const fetchSnapshot = (apiKey, username, baseUrl = DEFAULT_URL, simulationId = null) => invoke({ action: "snapshot", apiKey, username, baseUrl, ...(simulationId ? { simulationId } : {}) });
export const fetchLastSetpoints = (apiKey, username, simulationId, baseUrl = DEFAULT_URL) => invoke({ action: "lastSetpoints", apiKey, username, baseUrl, simulationId });
export const pushSetpoints = (apiKey, username, simulationId, data, opts = {}, baseUrl = DEFAULT_URL) => invoke({ action: "setpoints", apiKey, username, baseUrl, simulationId, data, shouldPause: opts.shouldPause ?? false, shouldComplete: opts.shouldComplete ?? false, timeStep: opts.timeStep ?? 0 });
