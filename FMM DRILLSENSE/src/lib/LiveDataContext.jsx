import { createContext, useContext, useState, useRef, useEffect, useCallback } from "react";
import { fetchSnapshot, listSimulations, pushSetpoints } from "@/lib/openlab";
import { fetchConnectorSnapshot } from "@/lib/connector";
import { useThresholdAlerts } from "@/hooks/useThresholdAlerts";
import { sourceFreshness } from "@/lib/measurementQuality";
import { mapOpenLabData } from "@/lib/openlabMapper";
import { buildOpenLabSetpoints } from "@/lib/openlabSetpoints";
import db from "@/lib/db";

const STORAGE_KEY = "drillsense.connector.session.v2";
const MAX_HISTORY = 200;
const POLL_MS = 3000;
const TICK_MS = 200;

const LiveDataContext = createContext(null);

// Credentials stay in memory only; the saved session never contains them.
const publicConnection = (connection) => {
  if (!connection) return null;
  const { apiKey, password, token, secret, ...safe } = connection; // eslint-disable-line no-unused-vars
  return safe;
};
const loadSavedConnection = () => { try { return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null"); } catch { return null; } };
const saveConnection = (connection) => { try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(publicConnection(connection))); } catch { /* storage may be disabled */ } };
const clearSavedConnection = () => { try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ } };
const activeSimulation = (simulation) => {
  const status = String(simulation?.status || simulation?.Status || "").toLowerCase();
  return ["running", "created", "paused", "initialized"].includes(status);
};

export const LiveDataProvider = ({ children }) => {
  const [connection, setConnection] = useState(null);
  const [liveData, setLiveData] = useState(null);
  const [dataHistory, setDataHistory] = useState([]);
  const [hiRateTick, setHiRateTick] = useState(null);
  const [fetchStatus, setFetchStatus] = useState("idle");
  const [fetchError, setFetchError] = useState(null);
  const [simulationActive, setSimulationActive] = useState(false);
  const [simulations, setSimulations] = useState([]);
  const [activeSimulationId, setActiveSimulationId] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const intervalRef = useRef(null);
  const tickRef = useRef(null);
  const lastTwoRef = useRef([]);
  const lastSequenceRef = useRef(null);
  // Bumped on every start/stop so a slow response from a previous source or simulation can never overwrite the current one.
  const generationRef = useRef(0);

  useEffect(() => { db.auth.me().then(setCurrentUser).catch(() => {}); }, []);

  const stopPolling = useCallback(() => {
    generationRef.current += 1;
    clearInterval(intervalRef.current);
    clearInterval(tickRef.current);
    intervalRef.current = null;
    tickRef.current = null;
    lastTwoRef.current = [];
    lastSequenceRef.current = null;
    setHiRateTick(null);
    setFetchStatus("idle");
  }, []);

  const refreshSimulations = useCallback(async (conn) => {
    if (conn?.sourceId !== "openlab") return [];
    const result = await listSimulations(conn.apiKey, conn.username, conn.url);
    if (result?.ok === false) throw new Error(result.message || "OpenLab did not accept the connection.");
    const list = Array.isArray(result?.simulations) ? result.simulations : [];
    setSimulations(list);
    return list;
  }, []);

  const fetchFromSource = useCallback(async (conn, simId) => {
    if (conn.sourceId === "openlab") {
      const result = await fetchSnapshot(conn.apiKey, conn.username, conn.url, simId || conn.simulationId || null);
      if (!result?.ok || !result?.data) return { mapped: null, error: result?.message || "OpenLab returned no live data" };
      const mapped = mapOpenLabData(result.data);
      return mapped
        ? { mapped: { ...mapped, sequenceId: mapped.sequenceId ?? result.timestep ?? null, _openlabTimestep: result.timestep, _openlabSimulationId: result.simulationId }, error: null }
        : { mapped: null, error: "OpenLab returned no numeric channels" };
    }
    const result = await fetchConnectorSnapshot(conn);
    return result?.data
      ? { mapped: { ...result.data, source: conn.sourceId, receivedAt: result.receivedAt }, error: null }
      : { mapped: null, error: "The data source returned no readable measurements" };
  }, []);

  const startPolling = useCallback((conn, simId) => {
    stopPolling();
    const generation = generationRef.current;
    const current = () => generation === generationRef.current;
    setFetchStatus("fetching");
    setDataHistory([]);
    setLiveData(null);
    let inFlight = false;

    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const r = await fetchFromSource(conn, simId);
        if (!current()) return;
        if (!r.mapped) { setSimulationActive(false); setFetchStatus("no_sim"); setFetchError(r.error); return; }
        const stamped = { ...r.mapped, _t: Date.now(), stale: false };
        stamped.sourceQuality = sourceFreshness({ observedAt: stamped.observedAt, receivedAt: Date.parse(stamped.receivedAt) || Date.now(), sequenceId: stamped.sequenceId, previousSequenceId: lastSequenceRef.current });
        stamped.stale = stamped.sourceQuality.stale || stamped.sourceQuality.repeated || stamped.sourceQuality.clockProblem;
        lastSequenceRef.current = stamped.sequenceId;
        if (stamped.flowIn != null && stamped.flowOut != null) stamped.flowDelta = stamped.flowOut - stamped.flowIn;
        setLiveData(stamped);
        setDataHistory((previous) => [...previous.slice(-MAX_HISTORY + 1), stamped]);
        setFetchStatus("live");
        setFetchError(null);
        setSimulationActive(true);
        const buffer = lastTwoRef.current;
        lastTwoRef.current = buffer.length ? [buffer[buffer.length - 1], stamped] : [stamped];
      } catch (e) {
        if (!current()) return;
        setFetchStatus("error");
        setFetchError(e.message || "The data source request failed");
      } finally {
        inFlight = false;
      }
    };

    // Smooth the 3 second readings into 200 ms ticks for the live gauges.
    const tick = () => {
      const buffer = lastTwoRef.current;
      if (!buffer.length) return;
      if (buffer.length === 1) { setHiRateTick({ ...buffer[0], _t: Date.now() }); return; }
      const [a, z] = buffer;
      const span = Math.max(1, z._t - a._t);
      const f = Math.min(1.5, Math.max(0, (Date.now() - z._t) / span));
      const out = { ...z, _t: Date.now(), interpolated: true };
      for (const k of Object.keys(z)) if (typeof a[k] === "number" && typeof z[k] === "number") out[k] = z[k] + (z[k] - a[k]) * f;
      setHiRateTick(out);
    };

    poll();
    intervalRef.current = setInterval(poll, POLL_MS);
    tickRef.current = setInterval(tick, TICK_MS);
  }, [fetchFromSource, stopPolling]);

  const disconnect = useCallback(() => {
    clearSavedConnection();
    stopPolling();
    setConnection(null);
    setLiveData(null);
    setDataHistory([]);
    setFetchError(null);
    setSimulationActive(false);
    setSimulations([]);
    setActiveSimulationId(null);
  }, [stopPolling]);

  // Connecting never leaves a half-connected state: any failure resets everything and the error reaches the screen.
  const connect = useCallback(async (conn) => {
    if (conn?.sourceId === "openlab" && !conn?.apiKey) throw new Error("Enter your OpenLab API key to connect.");
    if (conn?.sourceId !== "openlab" && !(conn?.endpoint || conn?.url)) throw new Error("Enter the server address of your data source.");
    stopPolling();
    setFetchError(null);
    try {
      const list = await refreshSimulations(conn);
      const chosen = conn.simulationId || list.find(activeSimulation)?.id || list[0]?.id || null;
      const next = { ...conn, simulationId: chosen };
      setConnection(next);
      setActiveSimulationId(chosen);
      saveConnection(next);
      startPolling(next, chosen);
    } catch (e) {
      disconnect();
      throw e;
    }
  }, [refreshSimulations, startPolling, stopPolling, disconnect]);

  const selectSimulation = useCallback((id) => {
    setActiveSimulationId(id);
    if (!connection) return;
    const next = { ...connection, simulationId: id };
    saveConnection(next);
    setConnection(next);
    startPolling(next, id);
  }, [connection, startPolling]);

  useEffect(() => {
    const saved = loadSavedConnection();
    if (saved?.sourceId) setFetchError("Connection details restored. Re-enter the connector credential to resume live data.");
  }, []);

  const setSetpoints = useCallback(async (data, opts = {}) => {
    if (!connection || connection.sourceId !== "openlab") return { ok: false, message: "Setpoint control is only available for OpenLab. Other data sources are read-only." };
    if (!activeSimulationId) return { ok: false, message: "Select a simulation first." };
    const { payload, errors } = buildOpenLabSetpoints(data);
    if (errors.length) return { ok: false, message: errors.join(" ") };
    if (!Object.keys(payload).length && !opts.shouldPause && !opts.shouldComplete) return { ok: false, message: "Change at least one setpoint first." };
    return pushSetpoints(connection.apiKey, connection.username, activeSimulationId, payload, opts, connection.url);
  }, [connection, activeSimulationId]);

  useEffect(() => () => stopPolling(), [stopPolling]);
  useThresholdAlerts({ liveData, wellName: connection?.wellName || null, wellId: connection?.wellId || null, userEmail: currentUser?.email || null });

  return (
    <LiveDataContext.Provider value={{
      connection, liveData, hiRateTick, dataHistory, fetchStatus, fetchError, simulationActive, simulations, activeSimulationId,
      isConnected: !!connection, isLive: fetchStatus === "live", connect, disconnect, selectSimulation,
      refreshSimulations: () => connection && refreshSimulations(connection).catch((e) => setFetchError(e.message)), setSetpoints,
    }}>
      {children}
    </LiveDataContext.Provider>
  );
};

export function useLiveData() {
  const ctx = useContext(LiveDataContext);
  if (!ctx) throw new Error("useLiveData must be used inside LiveDataProvider");
  return ctx;
}
