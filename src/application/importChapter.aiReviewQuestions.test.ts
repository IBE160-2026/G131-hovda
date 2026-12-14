/// <reference types="vite/client" />
// Gjennomgangsspørsmål laget med KI i importen (story 4.5). De kommer fra
// `## Gjennomgangsspørsmål (laget med KI)` i innholdsfilen, aldri fra et KI-kall. Testene bruker de
// ekte filene for kapittel 1 uten `## Gjennomgangsspørsmål` og `## Modellsvar`, så alle delkapitlene
// med notater blir «klart» med ekte sammendrag og spørsmålsbanker.
import { describe, expect, it } from "vitest";
import demoFile from "../../demo-data/demo.json";
import innhold1 from "../../G131-hovda/notater/IBE430/kapittel-1.innhold.md?raw";
import kapittel1 from "../../G131-hovda/notater/IBE430/kapittel-1.md?raw";
import { AI_REVIEW_INSTRUCTION_VERSION } from "@/domain/aiReviewQuestions";
import { parseNotesFile } from "@/domain/notesFile";
import { importChapter, importMessages, reportImport } from "./importChapter";
import { aiReviewInputHash } from "./summaryHash";
import { MemoryDataSource } from "./testing/MemoryDataSource";

const target = { courseCode: "IBE430", chapterNumber: 1 };
const outcome = "kunne beskrive arbeidsflyt, dataflyt, dokumentflyt og informasjonsflyt";

/** Kapittel 1 uten `## Gjennomgangsspørsmål`, som et kapittel uten egne spørsmål. */
const notesWithout = kapittel1.replace(/\r?\n## Gjennomgangsspørsmål\r?\n[\s\S]*?(?=\r?\n## )/, "");
/** Innholdsfila uten `## Modellsvar` (siste seksjon), som ikke passer uten egne spørsmål. */
const contentWithout = innhold1.split(/\r?\n## Modellsvar\r?\n/)[0];
/** Innholdsfila uten spørsmålsbankene, så ingen delkapitler er «klart». */
const contentWithoutBanks = contentWithout.replace(/\r?\n## Quizspørsmål\r?\n[\s\S]*$/, "");

/** Hashen KI-seksjonen skal ha med notatfila `notes`. */
async function hashFor(notes: string) {
  const parsed = parseNotesFile(notes);
  if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
  return aiReviewInputHash(parsed.value.chapter);
}

const hash = hashFor(notesWithout);

type Options = { hash?: string; texts?: string[]; outcomeOf?: (n: number) => string; count?: number };

const defaultText = (n: number) => `Forklar hvordan del ${n} av kapittelet henger sammen med resten.`;

/** `## Gjennomgangsspørsmål (laget med KI)` med 10 spørsmål og modellsvar. */
async function aiSection({ hash: h, texts, outcomeOf = () => outcome, count = 10 }: Options = {}) {
  const questions = Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    return `### ${n}\nSpørsmål:\n${texts?.[i] ?? defaultText(n)}\nLæringsutbytte:\n- «${outcomeOf(n)}»\nHovedpunkter:\n- Punkt ${n}.\n`;
  });
  return `\n\n## Gjennomgangsspørsmål (laget med KI)\n\n<!-- inputHash: ${h ?? (await hash)} -->\n\n${questions.join("\n")}`;
}

async function setup() {
  const data = new MemoryDataSource();
  await data.createCourse({
    code: "IBE430",
    name: "Virksomhetssystemer",
    learningOutcomes: demoFile.course.learningOutcomes,
    examForm: "",
  });
  return data;
}

async function run(data: MemoryDataSource, notes: string, content: string) {
  const result = await importChapter(data, notes, target, { content });
  if (result.status !== "ok") throw new Error(JSON.stringify(result));
  return result;
}

async function active(data: MemoryDataSource) {
  const listed = await data.listReviewQuestions(data.chapters[0].id);
  if (listed.status !== "ok") throw new Error("utilgjengelig");
  return listed.value.filter((q) => q.status === "aktiv");
}

describe("importChapter med gjennomgangsspørsmål laget med KI", () => {
  it("legger inn 10 aktive spørsmål med kilden ki og 10 modellsvar første gang", async () => {
    const data = await setup();
    const result = await run(data, notesWithout, contentWithout + (await aiSection()));
    expect(result.reviewQuestions).toEqual({ status: "noSection" });
    expect(result.aiReviewQuestions).toEqual({ status: "synced", active: 10, added: 10, retired: 0 });
    const questions = await active(data);
    expect(questions.map((q) => [q.position, q.text, q.source])).toEqual(
      Array.from({ length: 10 }, (_, i) => [i + 1, defaultText(i + 1), "ki"]),
    );
    expect(result.modelAnswers.map((a) => a.status)).toEqual(Array(10).fill("created"));
    expect(data.modelAnswers).toHaveLength(10);
    expect(data.modelAnswers[0]).toMatchObject({
      questionId: questions[0].id,
      learningOutcomes: [outcome],
      points: ["Punkt 1."],
      inputHash: await hash,
      promptVersion: AI_REVIEW_INSTRUCTION_VERSION,
    });
    const report = reportImport(result);
    expect(report.stdout).toContain("Gjennomgangsspørsmål laget med KI: 10 (10 nye)");
    expect(report.stdout).toContain("Modellsvar: 10 lagt inn");
    expect(report.code).toBe(0);
  });

  it("gir «uendret» og ingen nye rader ved ny kjøring med samme filer", async () => {
    const data = await setup();
    const content = contentWithout + (await aiSection());
    await run(data, notesWithout, content);
    const before = await active(data);
    const again = await run(data, notesWithout, content);
    expect(again.aiReviewQuestions).toEqual({ status: "synced", active: 10, added: 0, retired: 0 });
    expect(again.modelAnswers.map((a) => a.status)).toEqual(Array(10).fill("unchanged"));
    expect(await active(data)).toEqual(before);
    expect(data.reviewQuestions).toHaveLength(10);
    expect(data.modelAnswers).toHaveLength(10);
    const report = reportImport(again);
    expect(report.stdout).toContain("Gjennomgangsspørsmål laget med KI: 10 (uendret)");
    expect(report.stdout).toContain(importMessages.allUnchanged);
    expect(report.code).toBe(0);
  });

  it("synkroniserer endrede KI-spørsmål som spørsmål fra notatfila: nytt spørsmål, det gamle trekkes tilbake", async () => {
    const data = await setup();
    await run(data, notesWithout, contentWithout + (await aiSection()));
    const old = (await active(data))[2];
    const texts = Array.from({ length: 10 }, (_, i) => (i === 2 ? "Et omformulert spørsmål?" : defaultText(i + 1)));
    const result = await run(data, notesWithout, contentWithout + (await aiSection({ texts })));
    expect(result.aiReviewQuestions).toEqual({ status: "synced", active: 10, added: 1, retired: 1 });
    expect(data.reviewQuestions.find((q) => q.id === old.id)).toMatchObject({ status: "trukket", source: "ki" });
    expect((await active(data))[2]).toMatchObject({ text: "Et omformulert spørsmål?", source: "ki" });
    expect(result.modelAnswers.filter((a) => a.status === "created")).toEqual([{ number: 3, status: "created" }]);
  });

  it("legger ikke inn noe før alle delkapitlene med notater er klare, og sier hvorfor", async () => {
    const data = await setup();
    const result = await run(data, notesWithout, contentWithoutBanks + (await aiSection()));
    expect(result.aiReviewQuestions).toEqual({
      status: "notReady",
      numbers: ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"],
    });
    expect(data.reviewQuestions).toEqual([]);
    expect(data.modelAnswers).toEqual([]);
    const report = reportImport(result);
    expect(report.stdout).toContain(importMessages.aiReviewNotReady(["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"]));
    expect(report.code).toBe(0);
    // Når bankene kommer, er de klare i samme kjøring, og spørsmålene legges inn.
    const later = await run(data, notesWithout, contentWithout + (await aiSection()));
    expect(later.aiReviewQuestions).toEqual({ status: "synced", active: 10, added: 10, retired: 0 });
  });

  it("legger inn spørsmålene når et delkapittel uten notater ikke har innhold", async () => {
    const data = await setup();
    const notes = notesWithout.replace(/(\r?\n## Spørsmålsbank)/, "\n\n### 1.7 Ekstra\n\n*Ingen notater ennå.*\n$1");
    expect(await hashFor(notes)).toBe(await hash);
    const result = await run(data, notes, contentWithout + (await aiSection()));
    expect(result.summaries.at(-1)).toEqual({ number: "1.7", status: "noNotes" });
    expect(result.aiReviewQuestions).toEqual({ status: "synced", active: 10, added: 10, retired: 0 });
  });

  it("sier hvilket delkapittel som ikke er klart når notatet er endret etter sammendraget og banken", async () => {
    const data = await setup();
    await run(data, notesWithout, contentWithout + (await aiSection()));
    const changed = notesWithout.replace(/(### 1\.3 [^\r\n]*\r?\n)/, "$1\nEn ny setning i notatet.\n");
    const result = await run(data, changed, contentWithout + (await aiSection({ hash: await hashFor(changed) })));
    expect(result.aiReviewQuestions).toEqual({ status: "notReady", numbers: ["1.3"] });
    expect(reportImport(result).stdout).toContain(importMessages.aiReviewNotReady(["1.3"]));
  });

  it("sier at kapittelet har egne spørsmål, med kode 0, også når KI-seksjonen er utdatert", async () => {
    const data = await setup();
    await run(data, kapittel1, innhold1);
    const result = await run(data, notesWithout, contentWithout + (await aiSection({ hash: "c".repeat(64) })));
    expect(result.aiReviewQuestions).toEqual({ status: "ownQuestions" });
    const report = reportImport(result);
    expect(report.stderr).not.toContain(importMessages.aiReviewOutdated);
    expect(report.code).toBe(0);
  });

  it("hopper over en KI-seksjon med feil format når notatfila har egne spørsmål", async () => {
    const data = await setup();
    const broken = await aiSection({ count: 9, hash: "ABC" });
    const result = await run(data, kapittel1, innhold1 + broken);
    expect(result.aiReviewQuestions).toEqual({ status: "ownSection" });
    expect(result.reviewQuestions).toMatchObject({ status: "synced", active: 29 });
    expect(reportImport(result).code).toBe(0);
  });

  it("lar notatfilas egne spørsmål erstatte KI-spørsmålene, og hopper over KI-seksjonen uten feil", async () => {
    const data = await setup();
    const ai = await aiSection();
    await run(data, notesWithout, contentWithout + ai);
    const kiIds = (await active(data)).map((q) => q.id);
    // Notatfila får seksjonen igjen. Modellsvarene til de egne står i `## Modellsvar`.
    const result = await run(data, kapittel1, innhold1 + ai);
    expect(result.reviewQuestions).toEqual({ status: "synced", active: 29, added: 29, retired: 10 });
    expect(result.aiReviewQuestions).toEqual({ status: "ownSection" });
    const questions = await active(data);
    expect(questions).toHaveLength(29);
    expect(questions.every((q) => q.source === "notatfil")).toBe(true);
    expect(data.reviewQuestions.filter((q) => kiIds.includes(q.id)).every((q) => q.status === "trukket")).toBe(true);
    const report = reportImport(result);
    expect(report.stdout).toContain(importMessages.aiReviewOwnSection);
    expect(report.code).toBe(0);
  });

  it("legger ikke inn KI-spørsmål når kapittelet har aktive spørsmål fra notatfila fra før", async () => {
    const data = await setup();
    await run(data, kapittel1, innhold1);
    const before = await active(data);
    const result = await run(data, notesWithout, contentWithout + (await aiSection()));
    expect(result.aiReviewQuestions).toEqual({ status: "ownQuestions" });
    expect(await active(data)).toEqual(before);
    const report = reportImport(result);
    expect(report.stdout).toContain(importMessages.aiReviewOwnQuestions);
    expect(report.code).toBe(0);
  });

  it("skriver ingenting når hashen er utdatert, og gir kode 1", async () => {
    const data = await setup();
    const result = await run(data, notesWithout, contentWithout + (await aiSection({ hash: "c".repeat(64) })));
    expect(result.aiReviewQuestions).toEqual({ status: "outdated" });
    expect(data.reviewQuestions).toEqual([]);
    expect(data.modelAnswers).toEqual([]);
    const report = reportImport(result);
    expect(report.stdout).toContain(importMessages.aiReviewOutdatedLine);
    expect(report.stderr).toContain(importMessages.aiReviewOutdated);
    expect(report.code).toBe(1);
  });

  it("skriver ingenting når et læringsutbytte ikke står i emnet, og gir kode 1", async () => {
    const data = await setup();
    const outcomeOf = (n: number) => (n === 4 ? "kunne alt" : outcome);
    const result = await run(data, notesWithout, contentWithout + (await aiSection({ outcomeOf })));
    expect(result.aiReviewQuestions).toEqual({
      status: "unknownOutcome",
      questions: [{ number: 4, outcomes: ["kunne alt"] }],
    });
    expect(data.reviewQuestions).toEqual([]);
    expect(data.modelAnswers).toEqual([]);
    const report = reportImport(result);
    expect(report.stderr).toContain(importMessages.aiReviewUnknownOutcome(4, ["kunne alt"]));
    expect(report.code).toBe(1);
  });

  it("skriver ingenting når seksjonen har feil format, og gir norsk feil med linjenummer", async () => {
    const data = await setup();
    const result = await importChapter(data, notesWithout, target, {
      content: contentWithout + (await aiSection({ count: 9 })),
    });
    expect(result).toMatchObject({ status: "invalid", file: "content" });
    expect(result.status === "invalid" && result.errors).toEqual([
      expect.stringMatching(/^Linje \d+: «## Gjennomgangsspørsmål \(laget med KI\)» må ha nøyaktig 10 spørsmål, men har 9\.$/),
    ]);
    expect(data.chapters).toEqual([]);
  });

  it("sier fra og gir kode 1 når spørsmålene ikke kan lagres", async () => {
    const data = await setup();
    data.reviewWritesDown = true;
    const result = await run(data, notesWithout, contentWithout + (await aiSection()));
    expect(result.aiReviewQuestions).toEqual({ status: "failed", reason: importMessages.aiReviewNotSaved });
    const report = reportImport(result);
    expect(report.stderr).toContain(importMessages.aiReviewFailed);
    expect(report.code).toBe(1);
  });

  it("er som før uten KI-seksjon", async () => {
    const data = await setup();
    const result = await run(data, notesWithout, contentWithout);
    expect(result.aiReviewQuestions).toBeNull();
    expect(data.reviewQuestions).toEqual([]);
    expect(reportImport(result).stdout.some((l) => l.includes("laget med KI"))).toBe(false);
  });
});

describe("syncReviewQuestions med kilden ki", () => {
  it("endrer ingenting når kapittelet har aktive spørsmål fra notatfila", async () => {
    const data = await setup();
    await run(data, kapittel1, innhold1);
    const before = structuredClone(data.reviewQuestions);
    expect(await data.syncReviewQuestions(data.chapters[0].id, ["Ny?"], "ki")).toEqual({ status: "unavailable" });
    expect(data.reviewQuestions).toEqual(before);
  });
});
