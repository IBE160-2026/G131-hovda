/// <reference types="vite/client" />
// Tester tolkingen av innholdsfilen mot små eksempler for feilene og mot den ekte fila for kapittel 1.
import { describe, expect, it } from "vitest";
import innhold1 from "../../G131-hovda/notater/IBE430/kapittel-1.innhold.md?raw";
import kapittel1 from "../../G131-hovda/notater/IBE430/kapittel-1.md?raw";
import type { ChapterInput } from "./chapter";
import { CONTENT_INSTRUCTION_VERSION, parseContentFile } from "./contentFile";
import { parseNotesFile } from "./notesFile";

const notes: ChapterInput = {
  number: 1,
  title: "Kapittel én",
  learningGoals: "- mål",
  keyConcepts: "",
  subchapters: [
    { number: "1.1", title: "En", noteText: "Notat en" },
    { number: "1.2", title: "To", noteText: "Notat to" },
    { number: "1.3", title: "Tre", noteText: "*Ingen notater ennå.*" },
  ],
};

const target = { courseCode: "ibe430", chapterNumber: 1 };
const hashA = "a".repeat(64);
const hashB = "b".repeat(64);

const front = "---\nemne: IBE430\nkapittel: 1\ninstruksjon: innhold.v1\nmodell: claude-code/claude-opus-5-5\n---\n";

const golden = `${front}
## Sammendrag

### 1.1 En
<!-- inputHash: ${hashA} -->
Første avsnitt.

- punkt

### 1.2 Annen tittel enn i notatfilen

<!-- inputHash: ${hashB} -->
Andre.
`;

function errorsOf(text: string): string[] {
  const result = parseContentFile(text, notes, target);
  return result.ok ? [] : result.errors;
}

describe("parseContentFile", () => {
  it("tolker frontmatter og ett sammendrag per delkapittel", () => {
    expect(parseContentFile(golden, notes, target)).toEqual({
      ok: true,
      value: {
        courseCode: "IBE430",
        chapterNumber: 1,
        instruction: "innhold.v1",
        model: "claude-code/claude-opus-5-5",
        summaries: [
          { number: "1.1", inputHash: hashA, text: "Første avsnitt.\n\n- punkt", line: 10 },
          { number: "1.2", inputHash: hashB, text: "Andre.", line: 16 },
        ],
        questionBanks: [],
        modelAnswers: [],
        aiReviewQuestions: null,
        hasAiReviewSection: false,
        explanationQuestions: null,
      },
    });
  });

  it("godtar \\r\\n, BOM og en fil uten sammendrag", () => {
    expect(parseContentFile(`﻿${golden.replace(/\n/g, "\r\n")}`, notes, target).ok).toBe(true);
    const empty = parseContentFile(`${front}\n## Sammendrag\n`, notes, target);
    expect(empty.ok && empty.value.summaries).toEqual([]);
  });

  it("teller ikke overskrifter inne i kodeblokker", () => {
    const text = golden.replace("Andre.", "```md\n## Ikke en seksjon\n### 1.9 heller ikke\n```");
    const result = parseContentFile(text, notes, target);
    expect(result.ok && result.value.summaries[1].text).toBe("```md\n## Ikke en seksjon\n### 1.9 heller ikke\n```");
  });

  it("avviser feil emne og kapittel og manglende instruksjon og modell", () => {
    const text = golden
      .replace("emne: IBE430", "emne: IBE999")
      .replace("kapittel: 1", "kapittel: 2")
      .replace("instruksjon: innhold.v1\n", "")
      .replace("modell: claude-code/claude-opus-5-5", "modell:");
    expect(errorsOf(text)).toEqual([
      "Linje 5: frontmatter mangler «instruksjon».",
      "Linje 4: frontmatter mangler «modell».",
      "Linje 2: emne er IBE999 i innholdsfilen, men importen gjelder IBE430.",
      "Linje 3: kapittel er 2 i innholdsfilen, men filen er kapittel-1.innhold.md.",
    ]);
  });

  it("krever frontmatter", () => {
    expect(errorsOf("## Sammendrag\n")).toEqual(["Linje 1: filen må starte med frontmatter mellom to linjer med «---»."]);
    expect(errorsOf("---\nemne: IBE430\n")).toEqual([
      "Linje 1: frontmatter slutter aldri. Avslutt den med en linje med «---».",
    ]);
  });

  it("avviser tomt sammendrag og mer enn 600 ord", () => {
    const text = golden.replace("Første avsnitt.\n\n- punkt", "  ").replace("Andre.", Array(601).fill("ord").join(" "));
    expect(errorsOf(text)).toEqual([
      "Linje 10: delkapittel 1.1: Sammendraget er tomt.",
      "Linje 14: delkapittel 1.2: Sammendraget har 601 ord, mer enn 600.",
    ]);
  });

  it("avviser ukjent delkapittel, delkapittel uten notater og dobbelt delkapittel", () => {
    const extra = (n: string) => `\n### ${n} X\n<!-- inputHash: ${hashA} -->\nTekst.\n`;
    expect(errorsOf(golden + extra("1.9") + extra("1.3") + extra("1.1"))).toEqual([
      "Linje 29: delkapittel 1.1 står to ganger under «## Sammendrag» (første gang på linje 10).",
      "Linje 21: delkapittel 1.9 finnes ikke i notatfilen for kapittel 1.",
      "Linje 25: delkapittel 1.3 har ingen notater, så det kan ikke ha sammendrag.",
    ]);
  });

  it("avviser manglende og ugyldig hash", () => {
    const text = golden.replace(`<!-- inputHash: ${hashA} -->\n`, "").replace(hashB, "ABC");
    expect(errorsOf(text)).toEqual([
      "Linje 11: delkapittel 1.1 mangler «<!-- inputHash: … -->» rett under overskriften.",
      "Linje 17: inputHash for 1.2 må være 64 hex-tegn (0–9, a–f), men er «ABC».",
    ]);
  });

  it("avviser ukjente seksjoner, tekst utenfor delkapitler og overskrifter som ikke er delkapitler", () => {
    const text = `${front}\n# Tittel\n\n## Sammendrag\n\nInnledning.\n\n### Ikke et nummer\n\n## Annet\n\n### 1.1 En\n`;
    expect(errorsOf(text)).toEqual([
      "Linje 8: «# Tittel» er ikke en kjent seksjon. Bruk «## Sammendrag», «## Quizspørsmål», «## Modellsvar», «## Gjennomgangsspørsmål (laget med KI)» eller «## Forklaringsspørsmål».",
      "Linje 12: tekst under «## Sammendrag» må stå under et delkapittel («### n.m Tittel»).",
      "Linje 14: «### Ikke et nummer» er ikke et delkapittel. Skriv «### n.m Tittel».",
      "Linje 16: «## Annet» er ikke en kjent seksjon. Bruk «## Sammendrag», «## Quizspørsmål», «## Modellsvar», «## Gjennomgangsspørsmål (laget med KI)» eller «## Forklaringsspørsmål».",
      "Linje 18: «### 1.1 En» står utenfor «## Sammendrag», «## Quizspørsmål», «## Modellsvar», «## Gjennomgangsspørsmål (laget med KI)» og «## Forklaringsspørsmål».",
    ]);
  });

  it("avviser seksjonen to ganger og en kodeblokk som aldri slutter", () => {
    expect(errorsOf(`${golden}\n## Sammendrag\n`)).toEqual([
      "Linje 21: seksjonen «## Sammendrag» står to ganger (første gang på linje 8).",
    ]);
    expect(errorsOf(golden.replace("Andre.", "```\nAndre."))).toEqual(["Linje 19: kodeblokken som starter her, slutter aldri."]);
  });
});

describe("parseContentFile med modellsvar", () => {
  const reviewQuestions = [
    { text: "Hva er en prosess?", line: 30 },
    { text: "Hva er en flyt?", line: 31 },
  ];
  const answer = (heading: string) =>
    `\n### ${heading}\n<!-- inputHash: ${hashA} -->\nLæringsutbytte:\n- «kunne beskrive dataflyt»\nHovedpunkter:\n- Et punkt.\n`;
  // Linjen der `### ` for svar nummer `i` (fra 0) havner etter `golden` og `## Modellsvar`.
  const headingLine = (i: number) => golden.split("\n").length + 3 + i * 7;

  it("tolker ett modellsvar per spørsmål, med nummeret som nøkkel og teksten etter nummeret som hjelp", () => {
    const text = `${golden}\n## Modellsvar\n${answer("2 Hva er en flyt?")}${answer("1")}`;
    const result = parseContentFile(text, notes, target, undefined, reviewQuestions);
    expect(result.ok && result.value.modelAnswers).toEqual([
      { number: 2, inputHash: hashA, learningOutcomes: ["kunne beskrive dataflyt"], points: ["Et punkt."], line: headingLine(0) },
      { number: 1, inputHash: hashA, learningOutcomes: ["kunne beskrive dataflyt"], points: ["Et punkt."], line: headingLine(1) },
    ]);
  });

  it("avviser et nummer som ikke finnes, et nummer to ganger og en overskrift uten nummer", () => {
    const text = `${golden}\n## Modellsvar\n${answer("3")}${answer("1")}${answer("1")}${answer("Hva?")}`;
    expect(parseContentFile(text, notes, target, undefined, reviewQuestions)).toEqual({
      ok: false,
      errors: [
        `Linje ${headingLine(2)}: spørsmål 1 står to ganger under «## Modellsvar» (første gang på linje ${headingLine(1)}).`,
        `Linje ${headingLine(3)}: «### Hva?» er ikke et spørsmålsnummer. Skriv «### n», der n er nummeret i «## Gjennomgangsspørsmål».`,
        `Linje ${headingLine(0)}: spørsmål 3 finnes ikke i «## Gjennomgangsspørsmål» (notatfilen har 2).`,
      ],
    });
  });

  it("avviser modellsvar når notatfilen ikke har gjennomgangsspørsmål", () => {
    const text = `${golden}\n## Modellsvar\n${answer("1")}`;
    expect(parseContentFile(text, notes, target)).toEqual({
      ok: false,
      errors: [`Linje ${headingLine(0)}: notatfilen har ingen «## Gjennomgangsspørsmål», så spørsmål 1 kan ikke ha modellsvar.`],
    });
  });
});

describe("parseContentFile med gjennomgangsspørsmål laget med KI", () => {
  const aiQuestion = (n: number, text = `Hva er spørsmål ${n}?`) =>
    `\n### ${n}\nSpørsmål:\n${text}\nLæringsutbytte:\n- «kunne beskrive dataflyt»\nHovedpunkter:\n- Et punkt.\n`;
  const section = (body: string, hash = `<!-- inputHash: ${hashA} -->`) =>
    `${golden}\n## Gjennomgangsspørsmål (laget med KI)\n\n${hash}\n${body}`;
  const ten = (from = 1, to = 10) =>
    Array.from({ length: to - from + 1 }, (_, i) => aiQuestion(from + i)).join("");
  const sectionLine = golden.split("\n").length + 1;
  // Linjen der `### ` for spørsmål nummer `n` (fra 1) havner.
  const headingLine = (n: number) => sectionLine + 4 + (n - 1) * 8;

  it("tolker hashen under overskriften og 10 spørsmål med modellsvar, sortert på nummeret", () => {
    const text = section(`${aiQuestion(2)}${aiQuestion(1)}${ten(3)}`);
    const result = parseContentFile(text, notes, target);
    if (!result.ok) throw new Error(result.errors.join("\n"));
    const ai = result.value.aiReviewQuestions;
    expect(ai?.inputHash).toBe(hashA);
    expect(ai?.questions.map((q) => q.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(ai?.questions[0]).toEqual({
      number: 1,
      text: "Hva er spørsmål 1?",
      learningOutcomes: ["kunne beskrive dataflyt"],
      points: ["Et punkt."],
      line: headingLine(2),
    });
  });

  it("er `null` uten seksjonen", () => {
    const result = parseContentFile(golden, notes, target);
    expect(result.ok && result.value.aiReviewQuestions).toBeNull();
    expect(result.ok && result.value.hasAiReviewSection).toBe(false);
  });

  it("validerer ikke seksjonen når notatfilen har egne spørsmål, men sier at den finnes", () => {
    const broken = section(`Innledning.\n### Hva?\n${aiQuestion(1)}${aiQuestion(1)}`, "<!-- inputHash: ABC -->");
    const own = [{ text: "Hva er en prosess?", line: 30 }];
    const result = parseContentFile(broken, notes, target, undefined, own);
    if (!result.ok) throw new Error(result.errors.join("\n"));
    expect(result.value.aiReviewQuestions).toBeNull();
    expect(result.value.hasAiReviewSection).toBe(true);
    // Seksjonene etter den valideres som før.
    const after = parseContentFile(`${broken}\n## Annet\n`, notes, target, undefined, own);
    expect(after.ok ? [] : after.errors).toEqual([
      `Linje ${broken.split("\n").length + 1}: «## Annet» er ikke en kjent seksjon. Bruk «## Sammendrag», «## Quizspørsmål», «## Modellsvar», «## Gjennomgangsspørsmål (laget med KI)» eller «## Forklaringsspørsmål».`,
    ]);
  });

  it("avviser 9 spørsmål med linjenummer", () => {
    expect(errorsOf(section(ten(1, 9)))).toEqual([
      `Linje ${sectionLine}: «## Gjennomgangsspørsmål (laget med KI)» må ha nøyaktig 10 spørsmål, men har 9.`,
    ]);
  });

  it("avviser et spørsmål uten «Spørsmål:» med linjenummer, og ingenting tolkes", () => {
    const text = section(`${ten(1, 9)}\n### 10\nHva mangler?\nLæringsutbytte:\n- «x»\nHovedpunkter:\n- p\n`);
    expect(errorsOf(text)).toEqual([`Linje ${headingLine(10) + 1}: KI-spørsmål 10 mangler «Spørsmål:» rett under overskriften.`]);
  });

  it("avviser manglende eller ugyldig hash, tekst utenfor spørsmålene og doble spørsmål", () => {
    expect(errorsOf(section(ten(), ""))).toEqual([
      `Linje ${sectionLine}: «## Gjennomgangsspørsmål (laget med KI)» mangler «<!-- inputHash: … -->» rett under overskriften.`,
    ]);
    expect(errorsOf(section(ten(), "<!-- inputHash: ABC -->"))).toEqual([
      `Linje ${sectionLine + 2}: inputHash for KI-spørsmålene må være 64 hex-tegn (0–9, a–f), men er «ABC».`,
    ]);
    expect(errorsOf(section(`Innledning.\n${ten()}`))).toEqual([
      `Linje ${sectionLine + 3}: tekst under «## Gjennomgangsspørsmål (laget med KI)» må stå under et spørsmål («### n»).`,
    ]);
    const doubled = section(`${ten(1, 9)}${aiQuestion(10, "hva er  SPØRSMÅL 1?")}`);
    expect(errorsOf(doubled)).toEqual([
      `Linje ${headingLine(10)}: KI-spørsmål 10 er det samme som KI-spørsmål 1 (linje ${headingLine(1)}).`,
    ]);
    expect(errorsOf(section(`${ten()}${aiQuestion(3)}`))).toEqual([
      `Linje ${headingLine(11)}: KI-spørsmål 3 står to ganger under «## Gjennomgangsspørsmål (laget med KI)» (første gang på linje ${headingLine(3)}).`,
    ]);
  });
});

describe("parseContentFile med forklaringsspørsmål", () => {
  const question = (n: number | string, text = `Forklar del ${n}.`) =>
    `\n#### ${n}\nSpørsmål: ${text}\nLæringsutbytte:\n- «kunne beskrive dataflyt»\nHovedpunkter:\n- Et punkt.\n`;
  const three = (from = 1, to = 3) =>
    Array.from({ length: to - from + 1 }, (_, i) => question(from + i)).join("");
  const sub = (heading: string, body: string, hash = `<!-- inputHash: ${hashA} -->`) => `\n### ${heading}\n${hash}\n${body}`;
  const section = (body: string) => `${golden}\n## Forklaringsspørsmål\n${body}`;
  const sectionLine = golden.split("\n").length + 1;
  // Første `###` står rett under `##`-overskriften, og hvert spørsmål tar 7 linjer.
  const subLine = sectionLine + 2;
  const questionLine = (n: number) => subLine + 3 + (n - 1) * 7;

  it("tolker hashen og 3 spørsmål med modellsvar per delkapittel, sortert på nummeret", () => {
    const text = section(sub("1.1 En", `${question(2)}${question(1)}${question(3)}`) + sub("1.2 To", three(), `<!-- inputHash: ${hashB} -->`));
    const result = parseContentFile(text, notes, target);
    if (!result.ok) throw new Error(result.errors.join("\n"));
    const explanation = result.value.explanationQuestions;
    expect(explanation?.map((e) => [e.number, e.inputHash, e.line])).toEqual([
      ["1.1", hashA, subLine],
      ["1.2", hashB, subLine + 3 + 3 * 7],
    ]);
    expect(explanation?.[0].questions.map((q) => q.number)).toEqual([1, 2, 3]);
    expect(explanation?.[0].questions[0]).toEqual({
      number: 1,
      text: "Forklar del 1.",
      learningOutcomes: ["kunne beskrive dataflyt"],
      points: ["Et punkt."],
      line: questionLine(2),
    });
  });

  it("er `null` uten seksjonen, og en tom liste med seksjonen uten delkapitler", () => {
    const without = parseContentFile(golden, notes, target);
    expect(without.ok && without.value.explanationQuestions).toBeNull();
    const empty = parseContentFile(section(""), notes, target);
    expect(empty.ok && empty.value.explanationQuestions).toEqual([]);
  });

  it("avviser 2 eller 4 spørsmål med linjenummer", () => {
    expect(errorsOf(section(sub("1.1 En", three(1, 2))))).toEqual([
      `Linje ${subLine}: delkapittel 1.1 må ha nøyaktig 3 forklaringsspørsmål, men har 2.`,
    ]);
    expect(errorsOf(section(sub("1.1 En", three(1, 4))))).toEqual([
      `Linje ${questionLine(4)}: forklaringsspørsmål 4 for 1.1 finnes ikke. Bruk «#### 1» til «#### 3».`,
      `Linje ${subLine}: delkapittel 1.1 må ha nøyaktig 3 forklaringsspørsmål, men har 4.`,
    ]);
  });

  it("avviser et delkapittel uten notater og et som ikke finnes", () => {
    expect(errorsOf(section(sub("1.3 Tre", three()) + sub("1.9 Ni", three())))).toEqual([
      `Linje ${subLine}: delkapittel 1.3 har ingen notater, så det kan ikke ha forklaringsspørsmål.`,
      `Linje ${subLine + 3 + 3 * 7}: delkapittel 1.9 finnes ikke i notatfilen for kapittel 1.`,
    ]);
  });

  it("avviser doble spørsmål, dobbelt nummer, et nummer som ikke er et tall og tekst før første spørsmål", () => {
    const doubled = `${question(1)}${question(2)}${question(3, "forklar  DEL 1.")}`;
    expect(errorsOf(section(sub("1.1 En", doubled)))).toEqual([
      `Linje ${questionLine(3)}: forklaringsspørsmål 3 for 1.1 er det samme som spørsmål 1 (linje ${questionLine(1)}).`,
    ]);
    expect(errorsOf(section(sub("1.1 En", `${three()}${question(2)}`)))).toEqual([
      `Linje ${questionLine(4)}: forklaringsspørsmål 2 for 1.1 står to ganger (første gang på linje ${questionLine(2)}).`,
    ]);
    expect(errorsOf(section(sub("1.1 En", `${three()}${question("Hva?")}`)))).toEqual([
      `Linje ${questionLine(4)}: «#### Hva?» er ikke et spørsmålsnummer. Skriv «#### n», der n er fra 1 til 3.`,
    ]);
    expect(errorsOf(section(sub("1.1 En", `Innledning.\n${three()}`)))).toEqual([
      `Linje ${subLine + 2}: tekst under «### 1.1» må stå under et spørsmål («#### n»).`,
    ]);
  });

  it("avviser manglende eller ugyldig hash og et spørsmål uten «Spørsmål:» eller modellsvar", () => {
    expect(errorsOf(section(sub("1.1 En", three(), "")))).toEqual([
      `Linje ${subLine + 3}: forklaringsspørsmålene for 1.1 mangler «<!-- inputHash: … -->» rett under overskriften.`,
    ]);
    expect(errorsOf(section(sub("1.1 En", three(), "<!-- inputHash: ABC -->")))).toEqual([
      `Linje ${subLine + 1}: inputHash for forklaringsspørsmålene for 1.1 må være 64 hex-tegn (0–9, a–f), men er «ABC».`,
    ]);
    const noQuestion = `${three(1, 2)}\n#### 3\nForklar noe.\nHovedpunkter:\n- p\n`;
    expect(errorsOf(section(sub("1.1 En", noQuestion)))).toEqual([
      `Linje ${questionLine(3) + 1}: forklaringsspørsmål 3 for 1.1 mangler «Spørsmål:» rett under overskriften.`,
    ]);
    const noOutcome = `${three(1, 2)}\n#### 3\nSpørsmål: Forklar noe.\nHovedpunkter:\n- p\n`;
    expect(errorsOf(section(sub("1.1 En", noOutcome)))).toEqual([
      `Linje ${questionLine(3)}: forklaringsspørsmål 3 for 1.1 mangler «Læringsutbytte:».`,
    ]);
  });

  it("gir alle feilene i fila, også i andre seksjoner, så ingenting skrives", () => {
    const text = `${section(sub("1.1 En", three(1, 2)))}\n## Annet\n`;
    expect(errorsOf(text)).toHaveLength(2);
  });
});

describe("innholdsfilen for IBE430 kapittel 1", () => {
  it("er gyldig mot notatfilen og har sammendrag for alle seks delkapitlene og modellsvar til alle 29 spørsmålene", () => {
    const parsedNotes = parseNotesFile(kapittel1);
    if (!parsedNotes.ok) throw new Error(parsedNotes.errors.join("\n"));
    const { chapter, ownQuestions, reviewQuestions } = parsedNotes.value;
    const content = parseContentFile(innhold1, chapter, target, ownQuestions, reviewQuestions);
    if (!content.ok) throw new Error(content.errors.join("\n"));
    expect(content.value.instruction).toBe(CONTENT_INSTRUCTION_VERSION);
    expect(content.value.summaries.map((s) => s.number)).toEqual(["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"]);
    expect(content.value.modelAnswers.map((a) => a.number)).toEqual(Array.from({ length: 29 }, (_, i) => i + 1));
  });
});
