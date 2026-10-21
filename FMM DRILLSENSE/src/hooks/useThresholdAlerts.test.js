import { describe, expect, it } from "vitest";
import { detectBreaches, DEFAULT_THRESHOLDS } from "./useThresholdAlerts";

describe("threshold alert detection", () => {
  it("detects both positive and negative flow imbalance", () => {
    // flowDelta is in L/min and is converted to GPM; 100 L/min is about 26 GPM, above the 20 GPM threshold.
    expect(detectBreaches({ flowDelta: 100 }, null).some((item) => item.param === "flow_delta")).toBe(true);
    expect(detectBreaches({ flowDelta: -100 }, null).some((item) => item.param === "flow_delta")).toBe(true);
    expect(detectBreaches({ flowDelta: 30 }, null).some((item) => item.param === "flow_delta")).toBe(false);
  });
  it("detects pit losses as well as gains", () => {
    expect(detectBreaches({ pitVol: 11 }, { pitVol: 10 }).find((item) => item.param === "pit_volume").type).toBe("pit_gain");
    expect(detectBreaches({ pitVol: 9 }, { pitVol: 10 }).find((item) => item.param === "pit_volume").type).toBe("pit_loss");
  });
  it("implements ECD deviation explicitly", () => expect(detectBreaches({ ecd: 1.8, expectedEcd: 1.1 }, null, DEFAULT_THRESHOLDS).some((item) => item.param === "ecd_deviation")).toBe(true));
  it("does not treat stale source data as fresh evidence", () => expect(detectBreaches({}, null, DEFAULT_THRESHOLDS, { sourceStatus: "stale" }).some((item) => item.param === "data_quality")).toBe(true));
});
