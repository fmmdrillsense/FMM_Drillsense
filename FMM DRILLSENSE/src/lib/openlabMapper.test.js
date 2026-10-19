import { describe, expect, it } from "vitest";
import { mapOpenLabData, SCALAR_CHANNELS } from "./openlabMapper";
import { TIME_GRAPHS, DEPTH_GRAPHS } from "@/components/monitor/MultiTagChart";

const ch = (name, value, extra = {}) => ({ name, value, ...extra });

describe("OpenLab mapper", () => {
  it("maps every channel used by the time graphs", () => {
    const fields = new Set(SCALAR_CHANNELS.map(([field]) => field));
    for (const graph of TIME_GRAPHS) for (const series of graph.series) expect(fields.has(series.key), series.key).toBe(true);
  });

  it("keeps a genuine zero and leaves missing temperature unavailable", () => {
    const mapped = mapOpenLabData([ch("FlowRateIn", 0), ch("SurfaceRPM", 2)]);
    expect(mapped.flowIn).toBe(0);
    expect(mapped.rpm).toBe(120);
    expect(mapped.mudTempIn).toBeNull();
  });

  it("converts SI units to display units", () => {
    const mapped = mapOpenLabData([ch("SPP", 2e7), ch("FluidTemperatureIn", 323.15), ch("InstantaneousROP", 0.01), ch("WOB", 50000), ch("BitDepth", 2000)]);
    expect(mapped.spp).toBeCloseTo(200);
    expect(mapped.mudTempIn).toBeCloseTo(50);
    expect(mapped.rop).toBeCloseTo(36);
    expect(mapped.wob).toBeCloseTo(50);
    expect(mapped.bitDepth).toBe(2000);
  });

  it("builds depth profiles from an explicit depth axis", () => {
    const mapped = mapOpenLabData([ch("BitDepth", 1000), ch("ProfileDepth", [0, 500, 1000]), ch("AnnulusPressure", [1e5, 6e6, 1.2e7])]);
    expect(mapped.profiles.annulusPressure.depthEstimated).toBe(false);
    expect(mapped.profiles.annulusPressure.points.map((p) => p.value)).toEqual([1, 60, 120]);
  });

  it("marks depth spacing as estimated when the source sends no depth axis", () => {
    const mapped = mapOpenLabData([ch("BitDepth", 1000), ch("DrillstringTension", [100000, 50000, 0])]);
    expect(mapped.profiles.drillstringTension.depthEstimated).toBe(true);
    expect(mapped.profiles.drillstringTension.points.at(-1)).toEqual({ depth: 1000, value: 0 });
  });

  it("defines all ten depth graphs", () => expect(DEPTH_GRAPHS).toHaveLength(10));
});
