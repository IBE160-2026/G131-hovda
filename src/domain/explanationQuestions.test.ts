import { describe, expect, it } from "vitest";
import {
  EXPLANATION_INSTRUCTION_VERSION,
  explanationHashSource,
  normalizeExplanationQuestion,
  parseExplanationSubchapter,
} from "./explanationQuestions";
import { summaryHashSource } from "./summary";

const hash = "c".repeat(64);

/** Linjene under `### 1.1`, som innholdsfilen gir dem, fra linje 11. */
function body(text: string) {
  return text.split("\n").map((t, i) => ({ text: t, line: 11 + i }));
}

const question = (n: number, text = `Forklar del ${n}.`) =>
  `#### ${n}\nSpørsmål:\n${text}\nLæringsutbytte:\n- «kunne beskrive dataflyt»\nHovedpunkter:\n- Første punkt.\n  fortsetter her.\n`;

describe("parseExplanationSubchapter", () => {
  it("tolker hashen og 3 spørsmål med flerlinjet tekst og modellsvar", () => {
    const text = `<!-- inputHash: ${hash} -->\n\n${question(1, "Forklar forskjellen mellom\n  - a) dataflyt\n  - b) dokumentflyt")}${question(2)}${question(3)}`;
    const parsed = parseExplanationSubchapter("1.1", 10, body(text));
    if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
    expect(parsed.value.number).toBe("1.1");
    expect(parsed.value.inputHash).toBe(hash);
    expect(parsed.value.line).toBe(10);
    expect(parsed.value.questions[0]).toEqual({
      number: 1,
      text: "Forklar forskjellen mellom\n  - a) dataflyt\n  - b) dokumentflyt",
      learningOutcomes: ["kunne beskrive dataflyt"],
      points: ["Første punkt. fortsetter her."],
      line: 13,
    });
    expect(parsed.value.questions.map((q) => q.number)).toEqual([1, 2, 3]);
  });

  it("gir en norsk feil med linjenummer når hashen mangler", () => {
    expect(parseExplanationSubchapter("1.1", 10, body(question(1)))).toEqual({
      ok: false,
      errors: ["Linje 11: forklaringsspørsmålene for 1.1 mangler «<!-- inputHash: … -->» rett under overskriften."],
    });
    expect(parseExplanationSubchapter("1.1", 10, [])).toEqual({
      ok: false,
      errors: ["Linje 10: forklaringsspørsmålene for 1.1 mangler «<!-- inputHash: … -->» rett under overskriften."],
    });
  });

  it("gir feil for for få spørsmål og tom spørsmålstekst", () => {
    const text = `<!-- inputHash: ${hash} -->\n#### 1\nSpørsmål:\nLæringsutbytte:\n- «x»\nHovedpunkter:\n- p\n`;
    expect(parseExplanationSubchapter("1.1", 10, body(text))).toEqual({
      ok: false,
      errors: [
        "Linje 13: forklaringsspørsmål 1 for 1.1 har ingen tekst under «Spørsmål:».",
        "Linje 10: delkapittel 1.1 må ha nøyaktig 3 forklaringsspørsmål, men har 1.",
      ],
    });
  });
});

describe("normalizeExplanationQuestion", () => {
  it("ser bort fra store bokstaver og mellomrom", () => {
    expect(normalizeExplanationQuestion("  Forklar\n  DEL 1. ")).toBe(normalizeExplanationQuestion("forklar del 1."));
  });
});

describe("explanationHashSource", () => {
  const chapter = { learningGoals: "- mål", keyConcepts: "- begrep" };

  it("bruker notatene i delkapittelet, læringsmålene, nøkkelbegrepene og forklaring.v1, som for sammendrag", () => {
    expect(EXPLANATION_INSTRUCTION_VERSION).toBe("forklaring.v1");
    expect(explanationHashSource({ chapter, noteText: "Notat", instructionVersion: EXPLANATION_INSTRUCTION_VERSION })).toBe(
      summaryHashSource({ noteText: "Notat", learningGoals: "- mål", keyConcepts: "- begrep", instructionVersion: "forklaring.v1" }),
    );
  });

  it("endres når notatet endres, men ikke av usynlige forskjeller", () => {
    const of = (noteText: string) => explanationHashSource({ chapter, noteText, instructionVersion: "forklaring.v1" });
    expect(of("Notat")).not.toBe(of("Notat endret"));
    expect(of("Notat  \r\n")).toBe(of("Notat"));
  });
});
