import { describe, expect, it } from "vitest";
import { explanationOrder, lastAnswered, nextExplanationQuestion } from "./explanationPractice";

/** Gir tallene i rekkefølge, og så 0. */
function sequence(...values: number[]) {
  let i = 0;
  return () => values[i++] ?? 0;
}

describe("explanationOrder", () => {
  it("setter spørsmål som aldri er besvart, først", () => {
    const order = explanationOrder(["a", "b", "c"], new Map([["a", "2026-12-01T10:00:00Z"], ["c", "2026-12-02T10:00:00Z"]]), () => 0);
    expect(order[0]).toBe("b");
  });

  it("stokker de ubesvarte med tilfeldigheten som sendes inn", () => {
    const none = new Map<string, string>();
    // Fisher–Yates bakfra: i=2 bytter med 0, i=1 bytter med 1.
    expect(explanationOrder(["a", "b", "c"], none, sequence(0, 0.99))).toEqual(["c", "b", "a"]);
    // Største mulige tall bytter med seg selv hele veien.
    expect(explanationOrder(["a", "b", "c"], none, () => 0.999999)).toEqual(["a", "b", "c"]);
  });

  it("gir samme rekkefølge med samme tilfeldighet", () => {
    const none = new Map<string, string>();
    const ids = ["a", "b", "c", "d", "e"];
    expect(explanationOrder(ids, none, sequence(0.3, 0.7, 0.1, 0.5))).toEqual(
      explanationOrder(ids, none, sequence(0.3, 0.7, 0.1, 0.5)),
    );
  });

  it("tåler at tilfeldigheten gir 1", () => {
    expect(explanationOrder(["a", "b"], new Map(), () => 1).sort()).toEqual(["a", "b"]);
  });

  it("setter de besvarte etter når de sist ble besvart, eldste først (1., 2., 3. des)", () => {
    const at = new Map([
      ["a", "2026-12-01T10:00:00Z"],
      ["b", "2026-12-03T10:00:00Z"],
      ["c", "2026-12-02T10:00:00Z"],
    ]);
    expect(explanationOrder(["a", "b", "c"], at, () => 0)).toEqual(["a", "c", "b"]);
  });

  it("bruker den faste rekkefølgen når to er besvart samtidig, og tar hvert spørsmål én gang", () => {
    const at = new Map([
      ["b", "2026-12-01T10:00:00Z"],
      ["a", "2026-12-01T10:00:00Z"],
    ]);
    expect(explanationOrder(["b", "a", "b"], at, () => 0)).toEqual(["b", "a"]);
  });

  it("sammenligner svartidene som tid i PostgREST-formatet: helt sekund før halvt", () => {
    const at = new Map([
      ["a", "2026-12-01T10:00:00.5+00:00"],
      ["b", "2026-12-01T10:00:00+00:00"],
    ]);
    expect(explanationOrder(["a", "b"], at, () => 0)).toEqual(["b", "a"]);
  });

  it("gir en tom liste uten spørsmål", () => {
    expect(explanationOrder([], new Map(), () => 0)).toEqual([]);
  });
});

describe("lastAnswered", () => {
  it("gir det seneste tidspunktet per spørsmål", () => {
    const last = lastAnswered([
      { questionId: "a", answeredAt: "2026-12-02T10:00:00Z" },
      { questionId: "a", answeredAt: "2026-12-01T10:00:00Z" },
      { questionId: "b", answeredAt: "2026-12-01T10:00:00Z" },
    ]);
    expect([...last]).toEqual([
      ["a", "2026-12-02T10:00:00Z"],
      ["b", "2026-12-01T10:00:00Z"],
    ]);
  });

  it("finner det seneste som tid i PostgREST-formatet: halvt sekund etter helt", () => {
    const last = lastAnswered([
      { questionId: "a", answeredAt: "2026-12-01T10:00:00.5+00:00" },
      { questionId: "a", answeredAt: "2026-12-01T10:00:00+00:00" },
    ]);
    expect(last.get("a")).toBe("2026-12-01T10:00:00.5+00:00");
  });
});

describe("nextExplanationQuestion", () => {
  const active = new Set(["a", "b", "c"]);

  it("gir det første som ikke er besvart i økta", () => {
    expect(nextExplanationQuestion(["a", "b", "c"], new Set(["a"]), active)).toBe("b");
  });

  it("hopper over et spørsmål som er trukket tilbake", () => {
    expect(nextExplanationQuestion(["a", "b", "c"], new Set(["a"]), new Set(["a", "c"]))).toBe("c");
  });

  it("gir null når alle er tatt i økta", () => {
    expect(nextExplanationQuestion(["a", "b", "c"], new Set(["a", "b", "c"]), active)).toBeNull();
    expect(nextExplanationQuestion(["a", "b"], new Set(["a"]), new Set(["a"]))).toBeNull();
  });
});
