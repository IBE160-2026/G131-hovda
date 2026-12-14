import { describe, expect, it } from "vitest";
import {
  MODEL_ANSWER_INSTRUCTION_VERSION,
  modelAnswerHashSource,
  outcomeInCourse,
  parseModelAnswerBody,
  parseSelfAssessment,
} from "./modelAnswer";

const hash = "a".repeat(64);

/** Linjene under `### 6`, som innholdsfilen gir dem, fra linje 11. */
function body(text: string) {
  return text.split("\n").map((t, i) => ({ text: t, line: 11 + i }));
}

describe("parseModelAnswerBody", () => {
  it("tolker hash, læringsutbytte i «» og hovedpunkter, med innrykket fortsettelse", () => {
    const text = `<!-- inputHash: ${hash} -->\nLæringsutbytte:\n- «kunne beskrive dataflyt»\nHovedpunkter:\n- Første punkt\n  fortsetter her.\n- Andre punkt.\n`;
    expect(parseModelAnswerBody(6, 10, body(text))).toEqual({
      ok: true,
      value: {
        number: 6,
        inputHash: hash,
        learningOutcomes: ["kunne beskrive dataflyt"],
        points: ["Første punkt fortsetter her.", "Andre punkt."],
        line: 10,
      },
    });
  });

  it("krever hash rett under overskriften", () => {
    expect(parseModelAnswerBody(6, 10, body("Læringsutbytte:\n- «x»"))).toEqual({
      ok: false,
      errors: ["Linje 11: modellsvar 6 mangler «<!-- inputHash: … -->» rett under overskriften."],
    });
  });

  it("gir alle feilene: ugyldig hash, ordlyd uten «», manglende hovedpunkter og ukjente linjer", () => {
    const text = `<!-- inputHash: ABC -->\nLæringsutbytte:\n- kunne beskrive dataflyt\nTekst uten punkt.\n`;
    const result = parseModelAnswerBody(6, 10, body(text));
    expect(result).toEqual({
      ok: false,
      errors: [
        "Linje 11: inputHash for modellsvar 6 må være 64 hex-tegn (0–9, a–f), men er «ABC».",
        "Linje 14: «Tekst uten punkt.» er ukjent i modellsvar 6. Bruk «Læringsutbytte:» og «Hovedpunkter:» med én «- » per punkt.",
        "Linje 10: modellsvar 6 mangler «Hovedpunkter:».",
        "Linje 13: læringsutbyttet må stå ordrett i «» (for eksempel «- «kunne …»»), men er «kunne beskrive dataflyt».",
      ],
    });
  });

  it("krever minst ett læringsutbytte og ett hovedpunkt, og læringsutbyttet først", () => {
    const empty = parseModelAnswerBody(6, 10, body(`<!-- inputHash: ${hash} -->\nLæringsutbytte:\nHovedpunkter:\n`));
    expect(empty).toEqual({
      ok: false,
      errors: [
        "Linje 12: modellsvar 6 har ingen læringsutbytte under «Læringsutbytte:».",
        "Linje 13: modellsvar 6 har ingen punkter under «Hovedpunkter:».",
      ],
    });
    const order = parseModelAnswerBody(6, 10, body(`<!-- inputHash: ${hash} -->\nHovedpunkter:\n- p\nLæringsutbytte:\n- «x»\n`));
    expect(order.ok ? [] : order.errors).toContain("Linje 14: «Læringsutbytte:» må stå før «Hovedpunkter:» i modellsvar 6.");
  });
});

describe("modelAnswerHashSource", () => {
  const chapter = {
    learningGoals: "- mål",
    keyConcepts: "",
    subchapters: [
      { number: "1.1", title: "En", noteText: "Notat en" },
      { number: "1.2", title: "To", noteText: "*Ingen notater ennå.*" },
    ],
  };
  const source = (questionText: string, c = chapter) =>
    modelAnswerHashSource({ chapter: c, questionText, instructionVersion: MODEL_ANSWER_INSTRUCTION_VERSION });

  it("endres når spørsmålet, notatene eller instruksjonen endres, men ikke av mellomrom eller store bokstaver i spørsmålet", () => {
    expect(source("Hva er  en prosess?")).toBe(source("hva er en prosess?"));
    expect(source("Hva er en prosess?")).not.toBe(source("Hva er en flyt?"));
    const changed = { ...chapter, subchapters: [{ number: "1.1", title: "En", noteText: "Nytt notat" }] };
    expect(source("Hva er en prosess?", changed)).not.toBe(source("Hva er en prosess?"));
    expect(
      modelAnswerHashSource({ chapter, questionText: "Hva er en prosess?", instructionVersion: "modellsvar.v2" }),
    ).not.toBe(source("Hva er en prosess?"));
  });

  it("tar ikke med delkapitler uten notater eller titlene", () => {
    const retitled = { ...chapter, subchapters: [{ number: "1.1", title: "Ny tittel", noteText: "Notat en" }] };
    expect(source("Q?", retitled)).toBe(source("Q?"));
  });
});

describe("outcomeInCourse", () => {
  const course = "Ferdigheter\n- kunne beskrive arbeidsflyt, dataflyt,\n  dokumentflyt og informasjonsflyt";

  it("finner ordlyden uten hensyn til linjeskift, mellomrom og store bokstaver", () => {
    expect(outcomeInCourse("Kunne beskrive arbeidsflyt, dataflyt, dokumentflyt og informasjonsflyt", course)).toBe(true);
  });

  it("avviser ordlyd som ikke står der, og tom ordlyd", () => {
    expect(outcomeInCourse("kunne beskrive pengeflyt", course)).toBe(false);
    expect(outcomeInCourse("  ", course)).toBe(false);
    expect(outcomeInCourse("kunne", "")).toBe(false);
  });
});

describe("parseSelfAssessment", () => {
  it("godtar bare de tre verdiene", () => {
    expect(["det meste", "noe", "lite"].map(parseSelfAssessment)).toEqual(["det meste", "noe", "lite"]);
    expect([null, "", "alt", "Noe"].map(parseSelfAssessment)).toEqual([null, null, null, null]);
  });
});
