const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { createContext, useContext, useState, useRef, useEffect, useCallback } from "react";
import { fetchSnapshot, listSimulations, pushSetpoints } from "@/lib/openlab";
import { useThresholdAlerts } from "@/hooks/useThresholdAlerts";

const LiveDataContext = createContext(null);

export function LiveDataProvider({ children }) {
  const [connection, setConnection] = useState(null);
  const [liveData, setLiveData] = useState(null);
  const [dataHistory, setDataHistory] = useState([]);
  const [hiRateTick, setHiRateTick] = useState(null); // interpolated point @ ~200ms for sub-second detection
  const [fetchStatus, setFetchStatus] = useState("idle");
  const [fetchError, setFetchError] = useState(null);
  const [simulationActive, setSimulationActive] = useState(false);
  const [simulations, setSimulations] = useState([]);
  const [activeSimulationId, setActiveSimulationId] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const intervalRef = useRef(null);
  const tickRef = useRef(null);
  const lastTwoRef = useRef([]); // [prevSnapshot, latestSnapshot] for interpolation
  const MAX_HISTORY = 200;
  const TICK_MS = 200; // 0.2s — drives sub-second detection
  const POLL_MS = 3000;


  useEffect(() => {
    db.auth.me().then(u => setCurrentUser(u)).catch(() => {});
  }, []);

  const stopPolling = useCallback(() => {
    clearInterval(intervalRef.current);
    clearInterval(tickRef.current);
    intervalRef.current = null;
    tickRef.current = null;
    lastTwoRef.current = [];
    setHiRateTick(null);
    setFetchStatus("idle");
  }, []);


  const mapOpenLabData = useCallback((rawData) => {
    const channels = Array.isArray(rawData)
      ? rawData
      : (rawData?.channels || rawData?.tags || rawData?.data || rawData?.values || []);
    if (!channels || channels.length === 0) return null;

    const byName = new Map();
    for (const c of channels) {
      const key = (c.name ?? c.tag ?? c.mnemonic ?? c.id ?? "").toString();
      byName.set(key, c.value ?? c.actualValue ?? c.current ?? c.v ?? null);
    }
    const get = (...candidates) => {
      for (const k of candidates) {
        const v = byName.get(k);
        if (v != null && Number.isFinite(Number(v))) return Number(v);
      }
      return null;
    };

    // ---- Unit conversion: OpenLab returns SI base units. Convert to operator-friendly
    // units that match what OpenLab's own UI displays (bar, L/min, m³, m/h, SG, kN, kNm, °C).
    const PaToBar = (v) => (v == null ? null : v / 1e5);
    const m3sToLpm = (v) => (v == null ? null : v * 60000);
    const msToMh = (v) => (v == null ? null : v * 3600);
    const kgm3ToSG = (v) => (v == null ? null : v / 1000);
    const NToKN = (v) => (v == null ? null : v / 1000);
    const NmToKNm = (v) => (v == null ? null : v / 1000);
    const KToC = (v) => (v == null ? null : v - 273.15);

    const mapped = {
      time: new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),

      // Flow (L/min)
      flowIn:  m3sToLpm(get("FlowRateIn")),
      flowOut: m3sToLpm(get("FlowRateOut")),
      flowDelta: null,
      gas:     m3sToLpm(get("GasFlowRateOut")),
      reservoirInflow: m3sToLpm(get("ReservoirInflowRate")),

      // Pressure (bar)
      spp:               PaToBar(get("SPP")),
      downholePressure:  PaToBar(get("DownholePressure")),
      chokePressure:     PaToBar(get("ChokePressure")),
      bopPressure:       PaToBar(get("BOPPressure")),
      pwdPressure:       PaToBar(get("PWDPressure", "PWDAnnulusPressure")),
      mudReturnPressure: PaToBar(get("MudReturnPressure")),
      mudReturnDeltaP:   PaToBar(get("MudReturnPressureDelta")),

      // Density / ECD (SG)
      ecd:           kgm3ToSG(get("DownholeECD", "AnnulusECD")),
      pwdEcd:        kgm3ToSG(get("PWDECD")),
      mudDensityIn:  kgm3ToSG(get("MudDensityIn")),
      mudDensityOut: kgm3ToSG(get("MudDensityOut")),
      pitDensity:    kgm3ToSG(get("ActivePitDensity")),

      // Volumes (m³) — keep as m³
      pitVol:      get("ActivePitVolume"),
      liquidLevel: get("LiquidLevel"),
      influxMass:  get("TotalInfluxMass"), // kg

      // Drilling mechanics
      rop:      msToMh(get("InstantaneousROP")),                 // m/h
      rpm:      (() => { const v = get("SurfaceRPM"); return v == null ? null : v * 60; })(), // OpenLab SI Hz → rpm
      torque:   NmToKNm(get("SurfaceTorque")),                    // kNm
      wob:      NToKN(get("WOB")),                                // kN
      hookLoad: NToKN(get("HookLoad")),                           // kN

      // Depth / position (m), velocity (m/s)
      bitDepth:            get("BitDepth"),
      holeDepth:           get("TD"),
      topOfStringPosition: get("TopOfStringPosition", "BlockPosition"),
      topOfStringVelocity: get("TopOfStringVelocity", "BlockVelocity"),

      // Temperatures (°C)
      mudTempIn:  KToC(get("FluidTemperatureIn")),
      mudTempOut: KToC(get("FluidTemperatureOut")),
      pitTemp:    KToC(get("MudPitTemperature")),

      // Control / state
      chokeOpening: get("ChokeOpening"),
      inSlips:      get("StringInSlips"),

      // Legacy aliases (kept null — temperatures, not mud weights, were previously assigned)
      mudWeightIn:  null,
      mudWeightOut: null,

      source: "openlab_api",
    };

    const hasAny = Object.entries(mapped).some(([k, v]) =>
      !["time", "flowDelta", "source"].includes(k) && typeof v === "number" && Number.isFinite(v),
    );
    return hasAny ? mapped : null;
  }, []);

  const fetchFromSource = useCallback(async (conn, simId) => {
    if (conn.sourceId === "openlab") {
      const result = await fetchSnapshot(conn.apiKey, conn.username, conn.url, simId || conn.simulationId || null);
      if (!result?.ok || !result?.data) {
        setSimulationActive(false);
        return { mapped: null, error: result?.message || null };
      }
      const mapped = mapOpenLabData(result.data);
      if (!mapped) {
        setSimulationActive(false);
        return { mapped: null, error: "Snapshot returned but contained no numeric tag values" };
      }
      setSimulationActive(true);
      return { mapped, error: null };
    }
    if (conn.sourceId === "openai") return { mapped: null, error: null };

    if (conn.sourceId === "witsml" || conn.sourceId === "custom") {
      const res = await fetch(conn.endpoint || conn.url, {
        headers: { Authorization: `Bearer ${conn.apiKey}`, Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      const json = await res.json();
      return { mapped: { ...json, time: new Date().toLocaleTimeString(), source: "custom_api" }, error: null };
    }
    return { mapped: null, error: null };
  }, [mapOpenLabData]);

  const refreshSimulations = useCallback(async (conn) => {
    if (conn?.sourceId !== "openlab") return [];
    try {
      const r = await listSimulations(conn.apiKey, conn.username, conn.url);
      const list = Array.isArray(r?.simulations) ? r.simulations : [];
      setSimulations(list);
      return list;
    } catch {
      return [];
    }
  }, []);

  const startPolling = useCallback((conn, simIdInitial) => {
    stopPolling();
    setFetchStatus("fetching");
    setLiveData(null);
    setDataHistory([]);
    setFetchError(null);
    setSimulationActive(false);

    let inFlight = false;
    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        // Use the latest selected simulation ID from state via closure-safe ref-less read
        const simId = simIdInitial || conn.simulationId || null;
        const { mapped, error } = await fetchFromSource(conn, simId);
        if (!mapped) {
          setFetchStatus(prev => (prev === "live" ? "live" : "no_sim"));
          if (error) setFetchError(error);
          return;
        }
        if (mapped.flowIn != null && mapped.flowOut != null) {
          mapped.flowDelta = mapped.flowOut - mapped.flowIn;
        }
        const stamped = { ...mapped, _t: Date.now() };
        setLiveData(stamped);
        setFetchStatus("live");
        setFetchError(null);
        setDataHistory(prev => [...prev.slice(-MAX_HISTORY + 1), stamped]);
        // Update interpolation window
        const buf = lastTwoRef.current;
        lastTwoRef.current = buf.length === 0 ? [stamped] : [buf[buf.length - 1], stamped];
      } catch (err) {
        setFetchStatus(prev => (prev === "live" ? "live" : "error"));
        setFetchError(err.message);
      } finally {
        inFlight = false;
      }
    };

    // Sub-second tick stream: linearly interpolate the latest 2 real points.
    const NUMERIC_KEYS = [
      "flowIn","flowOut","flowDelta","gas","reservoirInflow",
      "spp","downholePressure","chokePressure","bopPressure","pwdPressure",
      "mudReturnPressure","mudReturnDeltaP",
      "ecd","pwdEcd","mudDensityIn","mudDensityOut","pitDensity",
      "pitVol","liquidLevel","influxMass",
      "rop","rpm","torque","wob","hookLoad",
      "bitDepth","holeDepth","topOfStringPosition","topOfStringVelocity",
      "mudTempIn","mudTempOut","pitTemp",
      "chokeOpening","inSlips",
    ];
    const tick = () => {
      const buf = lastTwoRef.current;
      if (buf.length === 0) return;
      if (buf.length === 1) { setHiRateTick({ ...buf[0], _t: Date.now() }); return; }
      const [a, b] = buf;
      const span = Math.max(1, (b._t || 0) - (a._t || 0));
      // Project slightly beyond b based on real-time elapsed since b (clamped to 1.5x span)
      const f = Math.min(1.5, Math.max(0, (Date.now() - (b._t || 0)) / span));
      const out = { _t: Date.now(), time: new Date().toLocaleTimeString() };
      for (const k of NUMERIC_KEYS) {
        const av = a[k], bv = b[k];
        if (typeof av === "number" && typeof bv === "number") {
          out[k] = bv + (bv - av) * f;
        } else if (typeof bv === "number") {
          out[k] = bv;
        }
      }
      setHiRateTick(out);
    };

    poll();
    intervalRef.current = setInterval(poll, POLL_MS);
    tickRef.current = setInterval(tick, TICK_MS);
  }, [fetchFromSource, stopPolling]);


  const connect = useCallback(async (conn) => {
    setConnection(conn);
    const list = await refreshSimulations(conn);
    // Auto-pick a running sim if user didn't specify
    let simId = conn.simulationId || null;
    if (!simId && list.length) {
      simId = (list.find(s => s.status === "Running")
            || list.find(s => s.status === "Created")
            || list[0])?.id || null;
    }
    setActiveSimulationId(simId);
    startPolling({ ...conn, simulationId: simId }, simId);
  }, [refreshSimulations, startPolling]);

  const selectSimulation = useCallback((simId) => {
    setActiveSimulationId(simId);
    if (connection) startPolling({ ...connection, simulationId: simId }, simId);
  }, [connection, startPolling]);

  const disconnect = useCallback(() => {
    stopPolling();
    setConnection(null);
    setLiveData(null);
    setDataHistory([]);
    setFetchError(null);
    setSimulationActive(false);
    setSimulations([]);
    setActiveSimulationId(null);
    setFetchStatus("idle");
  }, [stopPolling]);

  /**
   * Push setpoints to the active OpenLab simulation.
   * Input `data` is in display units (L/min, m/s, kN, m/h, 0-1, rpm); we convert to OpenLab SI before sending.
   */
  const setSetpoints = useCallback(async (data, opts = {}) => {
    if (!connection || connection.sourceId !== "openlab") {
      return { ok: false, message: "Setpoints only supported on OpenLab connections" };
    }
    if (!activeSimulationId) return { ok: false, message: "No active simulation selected" };

    // Convert display units → OpenLab SI base units
    const si = {};
    const numFin = (v) => v != null && v !== "" && Number.isFinite(+v);

    const modeIndex = (value, options, fallback = 0) => {
      const i = options.indexOf(value);
      return i >= 0 ? i : fallback;
    };

    // Pumps / rotary / hoisting — OpenLab setpoint names are case-sensitive.
    if (numFin(data.MainPumpFlowRate)) si.FlowRateIn = +data.MainPumpFlowRate / 60000;    // L/min → m³/s
    if (numFin(data.FlowRateIn))       si.FlowRateIn = +data.FlowRateIn / 60000;          // back-compat
    if (numFin(data.SurfaceRPM))       si.SurfaceRPM = +data.SurfaceRPM / 60;             // rpm → Hz
    if (numFin(data.TopOfStringVelocity)) si.TopOfStringVelocity = +data.TopOfStringVelocity;

    // Auto driller
    if (data.AutoDrillerMode === "WOB") si.WOBAutoDriller = true;
    if (data.AutoDrillerMode === "ROP") si.WOBAutoDriller = false;
    if (numFin(data.ROPSetpoint)) si.DesiredROP = +data.ROPSetpoint / 3600;    // m/h → m/s
    if (numFin(data.ROPLimit))    si.DesiredROP = +data.ROPLimit / 3600;
    if (numFin(data.WOBSetpoint)) si.DesiredWOB = +data.WOBSetpoint * 1000;    // kN → N
    if (numFin(data.DesiredWOB))  si.DesiredWOB = +data.DesiredWOB * 1000;

    // BOP
    if (data.BOPMode === "Open") si.BopChokeOpening = 1;
    if (data.BOPMode === "Water riser") si.BopChokeOpening = 0;

    // Lift pump (back-pressure pump)
    if (typeof data.LiftPumpControlMode === "string" && data.LiftPumpControlMode)
      si.LiftPumpControlMode = modeIndex(data.LiftPumpControlMode, ["Bypass", "Flow rate", "Lift delta pressure", "Lift pressure", "Bottom hole pressure", "PWD pressure", "Bottom hole ECD", "PWD ECD"]);
    if (numFin(data.LiftPumpFlowRate))
      si.LiftPumpFlowRate = +data.LiftPumpFlowRate / 60000;                    // L/min → m³/s

    // Choke
    if (typeof data.ChokeControlMode === "string" && data.ChokeControlMode)
      si.MPDControlMode = modeIndex(data.ChokeControlMode, ["Manual", "Choke delta pressure", "Stand pipe pressure", "PWD pressure", "PWD ECD"], 0);
    if (numFin(data.ChokeOpening)) {
      // Accept either 0–1 or 0–100 (% from the new UI). Detect by magnitude.
      const v = +data.ChokeOpening;
      const open = Math.max(0, Math.min(1, v > 1 ? v / 100 : v));
      si.RigChokeOpening = open;
      si.ChokeOpening = open;
    }

    // Mud pits / connection
    if (data.ActivePit === "Main") {
      si.MainPitMainPump = true;
      si.MainPitReturn = false;
    }
    if (data.ActivePit === "Return pit") {
      si.MainPitMainPump = false;
      si.MainPitReturn = true;
    }
    if (typeof data.ControlMainPit === "boolean")        si.ControlMainPit = data.ControlMainPit;
    if (typeof data.ContinuousCirculation === "boolean") si.UseContinuousCirculationSystem = data.ContinuousCirculation;


    return await pushSetpoints(connection.apiKey, connection.username, activeSimulationId, si, opts, connection.url);
  }, [connection, activeSimulationId]);

  useEffect(() => () => stopPolling(), [stopPolling]);

  useThresholdAlerts({
    liveData,
    wellName: connection?.wellName || null,
    wellId: connection?.wellId || null,
    userEmail: currentUser?.email || null,
  });

  return (
    <LiveDataContext.Provider value={{
      connection,
      liveData,
      hiRateTick,
      dataHistory,

      fetchStatus,
      fetchError,
      simulationActive,
      simulations,
      activeSimulationId,
      isConnected: !!connection,
      isLive: fetchStatus === "live",
      connect,
      disconnect,
      selectSimulation,
      refreshSimulations: () => connection && refreshSimulations(connection),
      setSetpoints,
    }}>
      {children}
    </LiveDataContext.Provider>
  );
}

export function useLiveData() {
  const ctx = useContext(LiveDataContext);
  if (!ctx) throw new Error("useLiveData must be used inside LiveDataProvider");
  return ctx;
}
