/// <reference types="vite/client" />
// Modellsvarene i importen (story 4.3). De kommer fra `## Modellsvar` i innholdsfilen, aldri fra KI.
import { describe, expect, it } from "vitest";
import demoFile from "../../demo-data/demo.json";
import innhold1 from "../../G131-hovda/notater/IBE430/kapittel-1.innhold.md?raw";
import kapittel1 from "../../G131-hovda/notater/IBE430/kapittel-1.md?raw";
import { MODEL_ANSWER_INSTRUCTION_VERSION } from "@/domain/modelAnswer";
import { parseNotesFile } from "@/domain/notesFile";
import { importChapter, importMessages, reportImport } from "./importChapter";
import { modelAnswerInputHash } from "./summaryHash";
import { MemoryDataSource } from "./testing/MemoryDataSource";

const target = { courseCode: "IBE430", chapterNumber: 1 };
const outcomes = "Ferdigheter\n- kunne beskrive arbeidsflyt, dataflyt, dokumentflyt og informasjonsflyt";
const outcome = "kunne beskrive arbeidsflyt, dataflyt, dokumentflyt og informasjonsflyt";

/** Notatfil med ett delkapittel og `review` i `## Gjennomgangsspørsmål`. */
function notesFile(review = "1. Hva er en flyt?\n2. Hva er en prosess?") {
  return `---\nemne: IBE430\nkapittel: 1\ntittel: "Kapittel én"\n---\n\n## Fordelt på delkapitler\n\n### 1.1 En\n\nNotat en\n\n## Gjennomgangsspørsmål\n\n${review}\n`;
}

/** Hashen modellsvaret til `question` skal ha med notatfila `notes`. */
async function hashFor(notes: string, question: string) {
  const parsed = parseNotesFile(notes);
  if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
  return modelAnswerInputHash(parsed.value.chapter, question);
}

type Answer = { number: number; hash: string; outcome?: string; points?: string[] };

function contentFile(answers: Answer[]) {
  const sections = answers.map(
    ({ number, hash, outcome: o = outcome, points = ["Et punkt."] }) =>
      `### ${number}\n<!-- inputHash: ${hash} -->\nLæringsutbytte:\n- «${o}»\nHovedpunkter:\n${points.map((p) => `- ${p}`).join("\n")}\n`,
  );
  return `---\nemne: IBE430\nkapittel: 1\ninstruksjon: innhold.v2\nmodell: claude-code/test-modell\n---\n\n## Modellsvar\n\n${sections.join("\n")}`;
}

async function setup(learningOutcomes = outcomes) {
  const data = new MemoryDataSource();
  await data.createCourse({ code: "IBE430", name: "Virksomhetssystemer", learningOutcomes, examForm: "" });
  return data;
}

async function run(data: MemoryDataSource, notes: string, content: string | null) {
  const result = await importChapter(data, notes, target, { content });
  if (result.status !== "ok") throw new Error(JSON.stringify(result));
  return result;
}

describe("importChapter med modellsvar", () => {
  it("lagrer modellsvaret på spørsmålet med modell og instruksjonsversjon, og sier at det andre mangler", async () => {
    const data = await setup();
    const notes = notesFile();
    const hash = await hashFor(notes, "Hva er en flyt?");
    const result = await run(data, notes, contentFile([{ number: 1, hash, points: ["Første.", "Andre."] }]));
    expect(result.modelAnswers).toEqual([
      { number: 1, status: "created" },
      { number: 2, status: "missing" },
    ]);
    const [first] = data.reviewQuestions;
    expect(data.modelAnswers).toEqual([
      expect.objectContaining({
        questionId: first.id,
        learningOutcomes: [outcome],
        points: ["Første.", "Andre."],
        inputHash: hash,
        modelId: "claude-code/test-modell",
        promptVersion: MODEL_ANSWER_INSTRUCTION_VERSION,
      }),
    ]);
    const report = reportImport(result);
    expect(report.stdout).toContain("Modellsvar: 1 lagt inn, 1 mangler");
    expect(report.code).toBe(0);
  });

  it("gir ingen ny versjon med samme innhold, og en ny versjon når teksten er endret", async () => {
    const data = await setup();
    const notes = notesFile();
    const hash = await hashFor(notes, "Hva er en flyt?");
    await run(data, notes, contentFile([{ number: 1, hash }]));
    const again = await run(data, notes, contentFile([{ number: 1, hash }]));
    expect(again.modelAnswers[0]).toEqual({ number: 1, status: "unchanged" });
    expect(reportImport(again).stdout).toContain(importMessages.allUnchanged);
    const changed = await run(data, notes, contentFile([{ number: 1, hash, points: ["Rettet punkt."] }]));
    expect(changed.modelAnswers[0]).toEqual({ number: 1, status: "created" });
    expect(data.modelAnswers.map((a) => a.points)).toEqual([["Et punkt."], ["Rettet punkt."]]);
    const latest = await data.listModelAnswers([data.reviewQuestions[0].id]);
    expect(latest.status === "ok" && latest.value.map((a) => a.points)).toEqual([["Rettet punkt."]]);
  });

  it("lagrer ikke et utdatert modellsvar når spørsmålet er endret, og gir kode 1", async () => {
    const data = await setup();
    const hash = await hashFor(notesFile(), "Hva er en flyt?");
    const notes = notesFile("1. Hva er en informasjonsflyt?\n2. Hva er en prosess?");
    const result = await run(data, notes, contentFile([{ number: 1, hash }]));
    expect(result.modelAnswers[0]).toEqual({ number: 1, status: "outdated" });
    expect(data.modelAnswers).toEqual([]);
    const report = reportImport(result);
    expect(report.stderr).toContain(importMessages.modelAnswersOutdated([1]));
    expect(report.code).toBe(1);
  });

  it("lagrer ikke et modellsvar når nummereringen er flyttet, fordi spørsmålsteksten er med i hashen", async () => {
    const data = await setup();
    const hash = await hashFor(notesFile(), "Hva er en flyt?");
    const notes = notesFile("1. Hva er en prosess?\n2. Hva er en flyt?");
    const result = await run(data, notes, contentFile([{ number: 1, hash }]));
    expect(result.modelAnswers[0]).toEqual({ number: 1, status: "outdated" });
  });

  it("lagrer ikke et modellsvar med ordlyd som ikke står i emnets læringsutbytte, og sier hvilken", async () => {
    const data = await setup();
    const notes = notesFile();
    const hash = await hashFor(notes, "Hva er en flyt?");
    const result = await run(data, notes, contentFile([{ number: 1, hash, outcome: "kunne alt" }]));
    expect(result.modelAnswers[0]).toEqual({ number: 1, status: "unknownOutcome", outcomes: ["kunne alt"] });
    expect(data.modelAnswers).toEqual([]);
    const report = reportImport(result);
    expect(report.stderr).toContain(importMessages.modelAnswerUnknownOutcome(1, ["kunne alt"]));
    expect(report.code).toBe(1);
  });

  it("sier fra og gir kode 1 når modellsvaret ikke kan lagres", async () => {
    const data = await setup();
    data.modelAnswerWritesDown = true;
    const notes = notesFile();
    const hash = await hashFor(notes, "Hva er en flyt?");
    const result = await run(data, notes, contentFile([{ number: 1, hash }]));
    expect(result.modelAnswers[0]).toEqual({ number: 1, status: "failed", reason: importMessages.modelAnswerNotSaved });
    const report = reportImport(result);
    expect(report.stderr).toContain(importMessages.modelAnswersFailed);
    expect(report.code).toBe(1);
  });

  it("sier fra og gir kode 1 når modellsvarene ikke kan leses", async () => {
    const data = await setup();
    data.modelAnswerReadsDown = true;
    const notes = notesFile();
    const hash = await hashFor(notes, "Hva er en flyt?");
    const result = await run(data, notes, contentFile([{ number: 1, hash }]));
    expect(result.modelAnswers).toEqual([
      { number: 1, status: "failed", reason: importMessages.unavailable },
      { number: 2, status: "failed", reason: importMessages.unavailable },
    ]);
    expect(data.modelAnswers).toEqual([]);
    expect(reportImport(result).code).toBe(1);
  });

  it("legger inn modellsvar til alle 29 spørsmålene i kapittel 1 fra de ekte filene, og andre kjøring er uendret", async () => {
    const data = await setup(demoFile.course.learningOutcomes);
    const first = await run(data, kapittel1, innhold1);
    expect(first.modelAnswers.map((a) => a.status)).toEqual(Array(29).fill("created"));
    expect(reportImport(first).code).toBe(0);
    const again = await run(data, kapittel1, innhold1);
    expect(again.modelAnswers.map((a) => a.status)).toEqual(Array(29).fill("unchanged"));
    expect(reportImport(again).stdout).toContain("Modellsvar: 29 uendret");
  });
});
