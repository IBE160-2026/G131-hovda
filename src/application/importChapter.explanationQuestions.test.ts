/// <reference types="vite/client" />
// Forklaringsspørsmål i importen (story 5.1). De kommer fra `## Forklaringsspørsmål` i innholdsfilen,
// aldri fra et KI-kall. Testene bruker små notatfiler, så hvert scenario i specen er lett å se.
import { describe, expect, it } from "vitest";
import demoFile from "../../demo-data/demo.json";
import innhold1 from "../../G131-hovda/notater/IBE430/kapittel-1.innhold.md?raw";
import kapittel1 from "../../G131-hovda/notater/IBE430/kapittel-1.md?raw";
import { EXPLANATION_INSTRUCTION_VERSION } from "@/domain/explanationQuestions";
import { importChapter, importMessages, prepareChapterImport, reportImport, type ImportOptions } from "./importChapter";
import { explanationInputHash } from "./summaryHash";
import { MemoryDataSource } from "./testing/MemoryDataSource";

type Sub = [number: string, title: string, note: string];

function notesFile(subchapters: Sub[]) {
  const body = subchapters.map(([n, t, note]) => `### ${n} ${t}\n\n${note}\n`).join("\n");
  return `---\nemne: IBE430\nkapittel: 1\ntittel: "Kapittel én"\n---\n\n## Læringsmål for kapittelet\n\n- mål\n\n## Fordelt på delkapitler\n\n${body}\n## Råtekst\n\n### Innliming 1\n\nrå\n`;
}

const subs: Sub[] = [
  ["1.1", "En", "Notat en"],
  ["1.2", "To", "Notat to"],
  ["1.3", "Tre", "Notat tre"],
  ["1.4", "Fire", "*Ingen notater ennå.*"],
];
const notes = notesFile(subs);
const changedNotes = notesFile([["1.1", "En", "Notat en, endret"], ...subs.slice(1)]);

const target = { courseCode: "IBE430", chapterNumber: 1 };
const outcome = "kunne beskrive arbeidsflyt, dataflyt, dokumentflyt og informasjonsflyt";
const model = "claude-code/test-modell";

const hashOf = (note: string) => explanationInputHash({ learningGoals: "- mål", keyConcepts: "" }, note);

type Entry = { number: string; hash: string; texts?: string[]; count?: number; outcomeOf?: (n: number) => string };

const defaultText = (sub: string, n: number) => `Forklar del ${n} av ${sub}.`;

function subSection({ number, hash, texts, count = 3, outcomeOf = () => outcome }: Entry) {
  const questions = Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    return `#### ${n}\nSpørsmål: ${texts?.[i] ?? defaultText(number, n)}\nLæringsutbytte:\n- «${outcomeOf(n)}»\nHovedpunkter:\n- Punkt ${n}.\n`;
  });
  return `### ${number} Tittel\n<!-- inputHash: ${hash} -->\n\n${questions.join("\n")}`;
}

function contentFile(entries: Entry[] | null) {
  const front = `---\nemne: IBE430\nkapittel: 1\ninstruksjon: innhold.v2\nmodell: ${model}\n---\n`;
  if (entries === null) return front;
  return `${front}\n## Forklaringsspørsmål\n\n${entries.map(subSection).join("\n")}`;
}

/** Innholdsfil med riktig hash for `numbers` med notatene i `notes`. */
async function contentFor(numbers: string[], extra: Partial<Entry> = {}, noteOf = (n: string) => subs.find((s) => s[0] === n)![2]) {
  return contentFile(await Promise.all(numbers.map(async (number) => ({ number, hash: await hashOf(noteOf(number)), ...extra }))));
}

async function setup() {
  const data = new MemoryDataSource();
  const { learningOutcomes } = demoFile.course;
  await data.createCourse({ code: "IBE430", name: "Virksomhetssystemer", learningOutcomes, examForm: "" });
  return data;
}

async function run(data: MemoryDataSource, notesText: string, options: ImportOptions) {
  const result = await importChapter(data, notesText, target, options);
  if (result.status !== "ok") throw new Error(JSON.stringify(result));
  return result;
}

const subId = (data: MemoryDataSource, number: string) => data.chapters[0].subchapters.find((s) => s.number === number)!.id;

async function active(data: MemoryDataSource, number: string) {
  const listed = await data.listExplanationQuestions(subId(data, number));
  if (listed.status !== "ok") throw new Error("utilgjengelig");
  return listed.value.filter((q) => q.status === "aktiv");
}

describe("importChapter med forklaringsspørsmål", () => {
  it("første import: 3 aktive per delkapittel med modellsvar, modell og instruksjonsversjon", async () => {
    const data = await setup();
    const result = await run(data, notes, { content: await contentFor(["1.1"]) });
    expect(result.explanationQuestions).toEqual({
      active: 3,
      subchapters: 1,
      outcomes: [{ number: "1.1", status: "created", added: 3, retired: 0 }],
    });
    const questions = await active(data, "1.1");
    expect(questions.map((q) => [q.position, q.text])).toEqual([
      [1, "Forklar del 1 av 1.1."],
      [2, "Forklar del 2 av 1.1."],
      [3, "Forklar del 3 av 1.1."],
    ]);
    expect(questions[0]).toMatchObject({
      subchapterId: subId(data, "1.1"),
      learningOutcomes: [outcome],
      points: ["Punkt 1."],
      inputHash: await hashOf("Notat en"),
      modelId: model,
      promptVersion: EXPLANATION_INSTRUCTION_VERSION,
      status: "aktiv",
      retiredAt: null,
    });
    const report = reportImport(result);
    expect(report.stdout).toContain("Forklaringsspørsmål: 3 i 1 delkapittel (3 nye)");
    expect(report.stderr).toEqual([]);
    expect(report.code).toBe(0);
  });

  it("ny kjøring med samme fil: «uendret» og ingen nye rader", async () => {
    const data = await setup();
    const content = await contentFor(["1.1", "1.2"]);
    await run(data, notes, { content });
    const again = await run(data, notes, { content });
    expect(again.explanationQuestions?.outcomes).toEqual([
      { number: "1.1", status: "unchanged" },
      { number: "1.2", status: "unchanged" },
    ]);
    expect(data.explanationQuestions).toHaveLength(6);
    expect(data.explanationReplaces).toBe(2);
    const report = reportImport(again);
    expect(report.stdout).toContain("Forklaringsspørsmål: 6 i 2 delkapitler (uendret)");
    expect(report.code).toBe(0);
  });

  it("notat endret uten ny fil: «utdatert» for 1.1, ingenting skrives, og koden blir 1", async () => {
    const data = await setup();
    const content = await contentFor(["1.1", "1.2"]);
    await run(data, notes, { content });
    const result = await run(data, changedNotes, { content });
    expect(result.explanationQuestions?.outcomes).toEqual([
      { number: "1.1", status: "outdated" },
      { number: "1.2", status: "unchanged" },
    ]);
    expect(data.explanationQuestions).toHaveLength(6);
    expect(data.explanationQuestions.every((q) => q.status === "aktiv")).toBe(true);
    const report = reportImport(result);
    expect(report.stdout).toContain("Forklaringsspørsmål: 6 i 2 delkapitler (utdatert for 1.1)");
    expect(report.stderr).toContain(importMessages.explanationOutdated(["1.1"]));
    expect(report.code).toBe(1);
  });

  it("lagrede spørsmål fra eldre notater, og fila har ingen for delkapittelet: «utdatert», de lagrede er urørt", async () => {
    const data = await setup();
    await run(data, notes, { content: await contentFor(["1.1", "1.2"]) });
    const result = await run(data, changedNotes, { content: await contentFor(["1.2"]) });
    expect(result.explanationQuestions?.outcomes).toEqual([
      { number: "1.1", status: "outdated" },
      { number: "1.2", status: "unchanged" },
    ]);
    expect(result.explanationQuestions).toMatchObject({ active: 6, subchapters: 2 });
    expect(reportImport(result).code).toBe(1);
  });

  it("nye spørsmål laget med ny hash: 3 nye aktive, de 3 gamle trukket tilbake, og ingenting slettes", async () => {
    const data = await setup();
    await run(data, notes, { content: await contentFor(["1.1"]) });
    const old = await active(data, "1.1");
    const content = await contentFor(["1.1"], { texts: ["Forklar a.", "Forklar b.", "Forklar c."] }, () => "Notat en, endret");
    const result = await run(data, changedNotes, { content });
    expect(result.explanationQuestions).toEqual({
      active: 3,
      subchapters: 1,
      outcomes: [{ number: "1.1", status: "created", added: 3, retired: 3 }],
    });
    expect((await active(data, "1.1")).map((q) => q.text)).toEqual(["Forklar a.", "Forklar b.", "Forklar c."]);
    expect(data.explanationQuestions).toHaveLength(6);
    for (const q of old) {
      expect(data.explanationQuestions.find((s) => s.id === q.id)).toMatchObject({
        status: "trukket",
        retiredAt: expect.any(String),
        learningOutcomes: [outcome],
      });
    }
    // De tilbaketrukne listes etter de aktive.
    const listed = await data.listExplanationQuestions(subId(data, "1.1"));
    expect(listed.status === "ok" && listed.value.map((q) => q.status)).toEqual([
      "aktiv",
      "aktiv",
      "aktiv",
      "trukket",
      "trukket",
      "trukket",
    ]);
    expect(reportImport(result).stdout).toContain("Forklaringsspørsmål: 3 i 1 delkapittel (3 nye, 3 trukket tilbake)");
  });

  it("trekker også tilbake spørsmål med samme tekst, siden alle de gamle erstattes", async () => {
    const data = await setup();
    await run(data, notes, { content: await contentFor(["1.1"]) });
    const result = await run(data, changedNotes, { content: await contentFor(["1.1"], {}, () => "Notat en, endret") });
    expect(result.explanationQuestions?.outcomes).toEqual([{ number: "1.1", status: "created", added: 3, retired: 3 }]);
    expect(data.explanationQuestions.filter((q) => q.status === "trukket")).toHaveLength(3);
  });

  it("feil antall: 2 eller 4 spørsmål gir en feil med linjenummer, og ingenting skrives", async () => {
    for (const count of [2, 4]) {
      const data = await setup();
      const result = await importChapter(data, notes, target, { content: await contentFor(["1.1"], { count }) });
      expect(result).toMatchObject({ status: "invalid", file: "content" });
      expect(result.status === "invalid" && result.errors.some((e) => /^Linje \d+: /.test(e))).toBe(true);
      expect(data.chapters).toEqual([]);
      expect(data.explanationQuestions).toEqual([]);
    }
  });

  it("uten notater: «### 1.4» uten notater gir en feil med linjenummer, og ingenting skrives", async () => {
    const data = await setup();
    const content = contentFile([{ number: "1.4", hash: "a".repeat(64) }]);
    const result = await importChapter(data, notes, target, { content });
    expect(result).toEqual({
      status: "invalid",
      file: "content",
      errors: ["Linje 10: delkapittel 1.4 har ingen notater, så det kan ikke ha forklaringsspørsmål."],
    });
    expect(data.chapters).toEqual([]);
  });

  it("ukjent læringsutbytte: ingenting for delkapittelet, de andre legges inn, og koden blir 1", async () => {
    const data = await setup();
    const content = contentFile([
      { number: "1.1", hash: await hashOf("Notat en"), outcomeOf: (n) => (n === 2 ? "kunne fly" : outcome) },
      { number: "1.2", hash: await hashOf("Notat to") },
    ]);
    const result = await run(data, notes, { content });
    expect(result.explanationQuestions?.outcomes).toEqual([
      { number: "1.1", status: "unknownOutcome", questions: [{ number: 2, outcomes: ["kunne fly"] }] },
      { number: "1.2", status: "created", added: 3, retired: 0 },
    ]);
    expect(await active(data, "1.1")).toEqual([]);
    expect(await active(data, "1.2")).toHaveLength(3);
    const report = reportImport(result);
    expect(report.stderr).toContain(importMessages.explanationUnknownOutcome("1.1", 2, ["kunne fly"]));
    expect(report.stdout).toContain("Forklaringsspørsmål: 3 i 1 delkapittel (3 nye, ukjent læringsutbytte for 1.1)");
    expect(report.code).toBe(1);
  });

  it("seksjonen mangler: som før, ingen linje, og lagrede spørsmål røres ikke", async () => {
    const data = await setup();
    await run(data, notes, { content: await contentFor(["1.1"]) });
    const before = structuredClone(data.explanationQuestions);
    const result = await run(data, changedNotes, { content: contentFile(null) });
    expect(result.explanationQuestions).toBeNull();
    expect(data.explanationQuestions).toEqual(before);
    const report = reportImport(result);
    expect(report.stdout.some((l) => l.startsWith("Forklaringsspørsmål"))).toBe(false);
    expect(report.code).toBe(0);
  });

  it("gir «feilet» og kode 1 når spørsmålene ikke kan lagres, og ingenting er endret", async () => {
    const data = await setup();
    data.explanationWritesDown = true;
    const result = await run(data, notes, { content: await contentFor(["1.1"]) });
    expect(result.explanationQuestions?.outcomes).toEqual([
      { number: "1.1", status: "failed", reason: importMessages.explanationNotSaved },
    ]);
    expect(data.explanationQuestions).toEqual([]);
    const report = reportImport(result);
    expect(report.stderr).toContain(importMessages.explanationFailed);
    expect(report.code).toBe(1);
  });

  it("gir «feilet» for alle delkapitlene når spørsmålene ikke kan leses, også dem som ikke står i seksjonen", async () => {
    const data = await setup();
    data.explanationReadsDown = true;
    const result = await run(data, notes, { content: await contentFor(["1.1"]) });
    expect(result.explanationQuestions?.outcomes).toEqual(
      ["1.1", "1.2", "1.3", "1.4"].map((number) => ({ number, status: "failed", reason: importMessages.unavailable })),
    );
    expect(reportImport(result).code).toBe(1);
  });

  it("notatene i delkapittelet er tømt, og fila har ingen nyere: de lagrede er «utdatert», og koden blir 1", async () => {
    const data = await setup();
    await run(data, notes, { content: await contentFor(["1.1", "1.2"]) });
    const emptied = notesFile([["1.1", "En", "*Ingen notater ennå.*"], ...subs.slice(1)]);
    const result = await run(data, emptied, { content: await contentFor(["1.2"]) });
    expect(result.explanationQuestions?.outcomes).toEqual([
      { number: "1.1", status: "outdated" },
      { number: "1.2", status: "unchanged" },
    ]);
    expect(data.explanationQuestions.every((q) => q.status === "aktiv")).toBe(true);
    const report = reportImport(result);
    expect(report.stderr).toContain(importMessages.explanationOutdated(["1.1"]));
    expect(report.code).toBe(1);
  });

  it("sier «Alt er uendret.» bare når forklaringsspørsmålene også er uendret", async () => {
    const data = await setup();
    await run(data, notes, { content: contentFile(null) });
    const content = await contentFor(["1.1"]);
    const added = await run(data, notes, { content });
    expect(reportImport(added).stdout).not.toContain(importMessages.allUnchanged);
    const again = await run(data, notes, { content });
    expect(reportImport(again).stdout).toContain(importMessages.allUnchanged);
  });
});

describe("de ekte filene for IBE430 kapittel 1", () => {
  it("er gyldige med 3 forklaringsspørsmål for hvert av de 6 delkapitlene", () => {
    const prepared = prepareChapterImport(kapittel1, target, { content: innhold1 });
    expect(prepared.status).toBe("ok");
    const explanation = prepared.status === "ok" ? prepared.content?.explanationQuestions : null;
    expect(explanation?.map((s) => s.number)).toEqual(["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"]);
    expect(explanation?.every((s) => s.questions.length === 3)).toBe(true);
  });
});
