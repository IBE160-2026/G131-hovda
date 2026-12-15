import { describe, expect, it } from "vitest";
import { compareInstants } from "./instant";

describe("compareInstants", () => {
  it("setter et helt sekund før et halvt i PostgREST-formatet, der tekst gir motsatt", () => {
    const whole = "2026-11-29T10:00:00+00:00";
    const half = "2026-11-29T10:00:00.5+00:00";
    expect(whole.localeCompare(half)).toBeGreaterThan(0);
    expect(compareInstants(whole, half)).toBeLessThan(0);
    expect(compareInstants(half, whole)).toBeGreaterThan(0);
  });

  it("gir 0 for samme tid i ulike formater", () => {
    expect(compareInstants("2026-11-29T10:00:00+00:00", "2026-11-29T10:00:00.000Z")).toBe(0);
    expect(compareInstants("2026-11-29T11:00:00+01:00", "2026-11-29T10:00:00Z")).toBe(0);
  });

  it("kaster for et ugyldig tidspunkt", () => {
    expect(() => compareInstants("ikke en tid", "2026-11-29T10:00:00Z")).toThrow("Ugyldig tidspunkt: ikke en tid");
  });
});
