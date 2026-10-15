import { describe, expect, it } from "vitest";
import { classificationMetrics, splitByGroup, warningLeadTime } from "./modelEvaluation";

describe("model evaluation", () => {
  it("splits by well to prevent row leakage", () => {
    expect(splitByGroup([{ well_id: "a" }, { well_id: "b" }, { well_id: "a" }])).toHaveLength(2);
  });
  it("reports rare-event errors separately", () => {
    const metrics = classificationMetrics([{ actual: true, predicted: true }, { actual: true, predicted: false }, { actual: false, predicted: true }]);
    expect(metrics.tp).toBe(1); expect(metrics.fn).toBe(1); expect(metrics.fp).toBe(1); expect(metrics.recall).toBeCloseTo(0.5);
  });
  it("calculates warning lead time", () => {
    expect(warningLeadTime([{ warning_at: "2026-01-01T00:00:00Z", event_at: "2026-01-01T01:30:00Z" }]).mean_minutes).toBe(90);
  });
});
