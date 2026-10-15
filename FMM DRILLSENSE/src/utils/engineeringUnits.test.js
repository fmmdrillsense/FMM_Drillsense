import { describe, expect, it } from "vitest";
import { convert, engineeringUnits } from "./engineeringUnits";

describe("engineering unit conversions", () => {
  it("converts common drilling field units", () => {
    expect(engineeringUnits.lpmToGpm(1)).toBeCloseTo(0.264172, 5);
    expect(engineeringUnits.m3ToBbl(1)).toBeCloseTo(6.28981, 5);
    expect(engineeringUnits.barToPsi(1)).toBeCloseTo(14.5038, 4);
    expect(engineeringUnits.sgToPpg(1)).toBeCloseTo(8.3454, 4);
    expect(engineeringUnits.kNmToKftLb(1)).toBeCloseTo(0.737562, 5);
  });

  it("rejects missing and non-numeric measurements", () => {
    expect(convert(null, engineeringUnits.barToPsi)).toBeNull();
    expect(convert("not-a-number", engineeringUnits.barToPsi)).toBeNull();
  });
});
