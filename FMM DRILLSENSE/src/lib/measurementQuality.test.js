import { describe, expect, it } from "vitest";
import { convertMeasurement, sourceFreshness, QUALITY_STATUS } from "./measurementQuality";

describe("measurement quality", () => {
  it("preserves a genuine zero", () => expect(convertMeasurement(0, (value) => value * 60000).value).toBe(0));
  it("keeps missing values unavailable", () => expect(convertMeasurement(null, (value) => value - 273.15).quality).toBe(QUALITY_STATUS.MISSING));
  it("rejects malformed values", () => expect(convertMeasurement("not-a-number", Number).value).toBeNull());
  it("flags implausible converted values", () => expect(convertMeasurement(500, (value) => value - 273.15, { min: -100, max: 200 }).quality).toBe(QUALITY_STATUS.SUSPECT));
  it("detects repeated and stale source samples", () => expect(sourceFreshness({ observedAt: "2026-10-19T09:00:00.000Z", receivedAt: Date.parse("2026-10-19T09:01:00.000Z"), sequenceId: 4, previousSequenceId: 4, maxAgeMs: 15000 })).toMatchObject({ repeated: true, stale: true, sourceStatus: "repeated" }));
});
