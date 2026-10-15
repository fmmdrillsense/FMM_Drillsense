import { describe, expect, it } from "vitest";
import { createDecisionRecord, dataQuality, shouldAbstain } from "./decisionRecord";

describe("decision record safeguards", () => {
  it("abstains when required evidence is missing or stale", () => {
    const result = shouldAbstain({ requiredInputs: ["flow", "pressure"], values: { flow: 10 }, staleAfterSeconds: 30, freshnessSeconds: 45 });
    expect(result.abstain).toBe(true);
    expect(result.reasons).toEqual(expect.arrayContaining(["missing_inputs:pressure", "stale_data"]));
  });
  it("creates an explicit no-recommendation record", () => {
    const record = createDecisionRecord({ episodeId: "e1", organizationId: "o1", recommendation: "Change setpoint", abstention: { abstain: true, reasons: ["outside_validated_range"] } });
    expect(record.abstained).toBe(true);
    expect(record.recommendation).toMatch(/No recommendation/);
  });
  it("preserves source freshness and units", () => {
    const quality = dataQuality({ source: "witsml", observedAt: "2026-01-01T00:00:00Z", receivedAt: "2026-01-01T00:00:10Z", units: { flow: "L/min" } });
    expect(quality.freshness_seconds).toBe(10);
    expect(quality.units.flow).toBe("L/min");
  });
});
