import { describe, expect, it } from "vitest";
import {
  AI_REVIEW_INSTRUCTION_VERSION,
  aiReviewHashSource,
  parseAiReviewQuestionBody,
  validateAiReviewQuestions,
  type ContentAiReviewQuestion,
} from "./aiReviewQuestions";
import { modelAnswerHashSource } from "./modelAnswer";

/** Linjene under `### 3`, som innholdsfilen gir dem, fra linje 21. */
function body(text: string) {
  return text.split("\n").map((t, i) => ({ text: t, line: 21 + i }));
}

const answer = "Læringsutbytte:\n- «kunne beskrive dataflyt»\nHovedpunkter:\n- Første punkt.\n- Andre punkt.";

function question(number: number, text = `Spørsmål ${number}?`): ContentAiReviewQuestion {
  return { number, text, learningOutcomes: ["kunne x"], points: ["p"], line: 10 + number * 5 };
}

describe("parseAiReviewQuestionBody", () => {
  it("tolker spørsmålsteksten under «Spørsmål:» med linjeskift og innrykk, og modellsvaret", () => {
    const text = `\nSpørsmål:\nForklar forskjellen mellom\n  - a) dataflyt\n  - b) dokumentflyt\n${answer}\n`;
    expect(parseAiReviewQuestionBody(3, 20, body(text))).toEqual({
      ok: true,
      value: {
        number: 3,
        text: "Forklar forskjellen mellom\n  - a) dataflyt\n  - b) dokumentflyt",
        learningOutcomes: ["kunne beskrive dataflyt"],
        points: ["Første punkt.", "Andre punkt."],
        line: 20,
      },
    });
  });

  it("godtar teksten på samme linje som «Spørsmål:»", () => {
    const parsed = parseAiReviewQuestionBody(3, 20, body(`Spørsmål: Hva er en flyt?\n${answer}`));
    expect(parsed.ok && parsed.value.text).toBe("Hva er en flyt?");
  });

  it("gir en norsk feil med linjenummer når «Spørsmål:» mangler", () => {
    expect(parseAiReviewQuestionBody(3, 20, body(`\nHva er en flyt?\n${answer}`))).toEqual({
      ok: false,
      errors: ["Linje 22: KI-spørsmål 3 mangler «Spørsmål:» rett under overskriften."],
    });
    expect(parseAiReviewQuestionBody(3, 20, body(""))).toEqual({
      ok: false,
      errors: ["Linje 20: KI-spørsmål 3 mangler «Spørsmål:» rett under overskriften."],
    });
  });

  it("gir feil for tom spørsmålstekst og manglende modellsvar", () => {
    expect(parseAiReviewQuestionBody(3, 20, body("Spørsmål:\n\nHovedpunkter:\n- p"))).toEqual({
      ok: false,
      errors: [
        "Linje 21: KI-spørsmål 3 har ingen tekst under «Spørsmål:».",
        "Linje 20: KI-spørsmål 3 mangler «Læringsutbytte:».",
      ],
    });
  });

  it("gir samme feil som modellsvar for læringsutbytte uten «»", () => {
    const parsed = parseAiReviewQuestionBody(3, 20, body("Spørsmål: Hva?\nLæringsutbytte:\n- kunne x\nHovedpunkter:\n- p"));
    expect(parsed).toEqual({
      ok: false,
      errors: ["Linje 23: læringsutbyttet må stå ordrett i «» (for eksempel «- «kunne …»»), men er «kunne x»."],
    });
  });
});

describe("validateAiReviewQuestions", () => {
  const ten = Array.from({ length: 10 }, (_, i) => question(i + 1));

  it("godtar nøyaktig 10 ulike spørsmål", () => {
    expect(validateAiReviewQuestions(ten, 7)).toEqual([]);
  });

  it("avviser 9 eller 11 spørsmål", () => {
    expect(validateAiReviewQuestions(ten.slice(0, 9), 7)).toEqual([
      "Linje 7: «## Gjennomgangsspørsmål (laget med KI)» må ha nøyaktig 10 spørsmål, men har 9.",
    ]);
    expect(validateAiReviewQuestions([...ten, question(11)], 7)).toEqual([
      "Linje 65: KI-spørsmål 11 finnes ikke. Bruk «### 1» til «### 10».",
      "Linje 7: «## Gjennomgangsspørsmål (laget med KI)» må ha nøyaktig 10 spørsmål, men har 11.",
    ]);
  });

  it("avviser samme spørsmål to ganger, uten hensyn til store bokstaver og mellomrom", () => {
    const questions = [...ten.slice(0, 9), question(10, "  spørsmål   2? ")];
    expect(validateAiReviewQuestions(questions, 7)).toEqual([
      "Linje 60: KI-spørsmål 10 er det samme som KI-spørsmål 2 (linje 20).",
    ]);
  });
});

describe("aiReviewHashSource", () => {
  const chapter = {
    learningGoals: "- mål",
    keyConcepts: "begrep",
    subchapters: [
      { number: "1.1", title: "En", noteText: "Notat en" },
      { number: "1.2", title: "To", noteText: "*Ingen notater ennå.*" },
    ],
  };

  it("dekker notatene i delkapitlene med notater og instruksjonsversjonen, ikke spørsmålstekst", () => {
    const source = aiReviewHashSource({ chapter, instructionVersion: AI_REVIEW_INSTRUCTION_VERSION });
    expect(JSON.parse(source)).toEqual(["- mål", "begrep", [["1.1", "Notat en"]], "ki-gjennomgang.v1"]);
    // Samme grunnlag som modellsvar, bare uten spørsmålet.
    const answerSource = JSON.parse(modelAnswerHashSource({ chapter, questionText: "Q", instructionVersion: "v" }));
    expect(JSON.parse(source).slice(0, 3)).toEqual(answerSource.slice(0, 3));
  });

  it("endres når et notat eller instruksjonen endres", () => {
    const base = aiReviewHashSource({ chapter, instructionVersion: AI_REVIEW_INSTRUCTION_VERSION });
    const changed = { ...chapter, subchapters: [{ number: "1.1", title: "En", noteText: "Notat en, endret" }] };
    expect(aiReviewHashSource({ chapter: changed, instructionVersion: AI_REVIEW_INSTRUCTION_VERSION })).not.toBe(base);
    expect(aiReviewHashSource({ chapter, instructionVersion: "ki-gjennomgang.v2" })).not.toBe(base);
  });
});
