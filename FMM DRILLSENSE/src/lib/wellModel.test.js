import { describe, it, expect } from "vitest";
import { computeExpected, compareLive } from "./wellModel";

describe("well model", () => {
  it("hydrostatic at 1000 m with 1.25 SG mud is ~122.6 bar", () => {
    const e = computeExpected({}, { bitDepth: 1000, flowIn: 0 });
    expect(e.hydrostatic).toBeCloseTo(122.58, 1);
    expect(e.ecd).toBeCloseTo(1.25, 3);
  });
  it("circulating raises ECD above mud weight and SPP above zero", () => {
    const e = computeExpected({}, { bitDepth: 2000, flowIn: 2000 });
    expect(e.ecd).toBeGreaterThan(1.25);
    expect(e.spp).toBeGreaterThan(50);
  });
  it("flags mud weight below pore pressure", () => {
    const e = computeExpected({ mud: { density_sg: 1.05 } }, { bitDepth: 1000, flowIn: 0 });
    expect(compareLive(e, {}).some((d) => d.key === "underbalance")).toBe(true);
  });
  it("flags SPP 25% above expected as critical", () => {
    const e = computeExpected({}, { bitDepth: 2000, flowIn: 2000 });
    const d = compareLive(e, { spp: e.spp * 1.25 }).find((x) => x.key === "spp");
    expect(d.severity).toBe("critical");
  });
});
