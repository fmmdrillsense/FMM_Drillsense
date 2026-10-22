import { describe, expect, it } from "vitest";
import { buildOpenLabSetpoints } from "./openlabSetpoints";

describe("OpenLab setpoint builder", () => {
  it("sends only the fields that were provided, so one change does not reset the others", () => {
    const { payload, errors } = buildOpenLabSetpoints({ MainPumpFlowRate: 3000 });
    expect(errors).toEqual([]);
    expect(Object.keys(payload)).toEqual(["FlowRateIn"]);
    expect(payload.FlowRateIn).toBeCloseTo(0.05, 10);
  });

  it("converts field units to SI", () => {
    const { payload } = buildOpenLabSetpoints({ SurfaceRPM: 120, ROPSetpoint: 36, WOBSetpoint: 50 });
    expect(payload.SurfaceRPM).toBeCloseTo(2, 10);
    expect(payload.DesiredROP).toBeCloseTo(0.01, 10);
    expect(payload.DesiredWOB).toBe(50000);
  });

  it("treats the choke opening as a percentage, so 1 means 1% and not fully open", () => {
    expect(buildOpenLabSetpoints({ ChokeOpening: 1 }).payload.RigChokeOpening).toBeCloseTo(0.01, 10);
    expect(buildOpenLabSetpoints({ ChokeOpening: 100 }).payload.RigChokeOpening).toBe(1);
  });

  it("maps modes and switches only when they are included", () => {
    const { payload } = buildOpenLabSetpoints({ AutoDrillerMode: "WOB", BOPMode: "Water riser", ChokeControlMode: "Stand pipe pressure", ControlMainPit: true });
    expect(payload).toMatchObject({ WOBAutoDriller: true, BopChokeOpening: 0, MPDControlMode: 2, ControlMainPit: true });
    expect(payload).not.toHaveProperty("UseAutoConnection");
  });

  it("rejects values that are not numbers or are outside a safe range", () => {
    const { payload, errors } = buildOpenLabSetpoints({ MainPumpFlowRate: -5, SurfaceRPM: "abc", ChokeOpening: 140 });
    expect(payload).toEqual({});
    expect(errors).toHaveLength(3);
  });

  it("returns an empty payload when nothing was changed", () => {
    expect(buildOpenLabSetpoints({}).payload).toEqual({});
  });
});
