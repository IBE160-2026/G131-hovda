/// <reference types="vite/client" />
// Demodataene (story 2.1, 4.6, 5.6): skjemaet og brukstilfellet som bygger dem fra datakilden.
import { describe, expect, it } from "vitest";
import demoFile from "../../demo-data/demo.json";
import innhold1 from "../../G131-hovda/notater/IBE430/kapittel-1.innhold.md?raw";
import kapittel1 from "../../G131-hovda/notater/IBE430/kapittel-1.md?raw";
import innhold2 from "../../G131-hovda/notater/IBE430/kapittel-2.innhold.md?raw";
import kapittel2 from "../../G131-hovda/notater/IBE430/kapittel-2.md?raw";
import innhold3 from "../../G131-hovda/notater/IBE430/kapittel-3.innhold.md?raw";
import kapittel3 from "../../G131-hovda/notater/IBE430/kapittel-3.md?raw";
import kapittel5 from "../../G131-hovda/notater/IBE430/kapittel-5.md?raw";
import {
  buildDemoData,
  DEMO_PLAN,
  demoMessages,
  serializeDemoData,
  validateDemoData,
  type DemoData,
  type DemoExplanationQuestion,
  type DemoReviewQuestion,
} from "./demoData";
import { studyPlanMessages } from "@/domain/studyPlan";
import { importChapter } from "./importChapter";
import { subchapterInputHash } from "./summaryHash";
import { MemoryDataSource } from "./testing/MemoryDataSource";

/** Emnets læringsutbytte, så importen godtar ordlyden i modellsvarene. */
const learningOutcomes = demoFile.course.learningOutcomes;

async function setup() {
  const data = new MemoryDataSource();
  await data.createCourse({
    code: "IBE430",
    name: "Virksomhetssystemer",
    learningOutcomes,
    examForm: "Skriftlig eksamen, 4 timer.",
  });
  return data;
}

async function importFile(data: MemoryDataSource, chapterNumber: number, notes: string, content?: string) {
  const result = await importChapter(data, notes, { courseCode: "IBE430", chapterNumber }, content ? { content } : {});
  if (result.status !== "ok") throw new Error(JSON.stringify(result));
}

/**
 * IBE430 med kapittel 1 (alle klare), kapittel 2 (2.1 klar, 2.2 og 2.4 uten bank) og kapittel 3
 * (ingen klare delkapitler), alle med gjennomgangsspørsmål og modellsvar.
 */
async function withChapters() {
  const data = await setup();
  await importFile(data, 1, kapittel1, innhold1);
  await importFile(data, 2, kapittel2, innhold2);
  await importFile(data, 3, kapittel3, innhold3);
  return data;
}

const chapterNumber = (data: MemoryDataSource, n: number) => data.chapters.find((c) => c.number === n)!;

const sub = (data: MemoryDataSource, number: string) =>
  data.chapters.flatMap((c) => c.subchapters).find((s) => s.number === number)!;

const chapterOf = (data: MemoryDataSource, number: string) =>
  data.chapters.find((c) => c.subchapters.some((s) => s.number === number))!;

/** En ny klar bank for delkapittelet med samme hash som notatet har nå. `themes[i]` er temaet til spørsmål i. */
async function addBank(data: MemoryDataSource, number: string, themes: string[]) {
  const chapter = chapterOf(data, number);
  const s = sub(data, number);
  await data.addQuestionBank({
    subchapterId: s.id,
    modelId: "claude-code/test",
    promptVersion: "innhold.v2",
    inputHash: await subchapterInputHash(chapter, s.noteText),
    contentHash: "c".repeat(64),
    themes: [...new Set(themes)],
    questions: themes.map((theme, i) => ({
      question: `Spørsmål ${i + 1}?`,
      options: ["A", "B", "C", "D"],
      correctIndex: i % 4,
      explanation: "Fordi.",
      theme,
      sourceNumber: null,
      originalText: null,
    })),
  });
}

/** Gjør delkapittelet klart med et sammendrag og en bank. */
async function makeReady(data: MemoryDataSource, number: string) {
  const chapter = chapterOf(data, number);
  const s = sub(data, number);
  await data.addSummaryVersion({
    subchapterId: s.id,
    status: "klart",
    text: `Sammendrag av ${number}.`,
    modelId: "claude-code/test",
    promptVersion: "innhold.v2",
    inputHash: await subchapterInputHash(chapter, s.noteText),
  });
  await addBank(data, number, Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? "Alfa" : "Beta")));
}

async function build(data: MemoryDataSource) {
  const result = await buildDemoData(data, "IBE430");
  if (result.status !== "ok") throw new Error(JSON.stringify(result));
  return result;
}

const numbers = (demo: DemoData) => demo.chapters.flatMap((c) => c.subchapters.map((s) => s.number));

/** Fem gjennomgangsspørsmål med modellsvar for kapittelet. */
const reviewQuestions = (chapter: number): DemoReviewQuestion[] =>
  Array.from({ length: 5 }, (_, i) => ({
    id: `demo-k${chapter}-r0${i + 1}`,
    text: `Gjennomgang ${i + 1}?`,
    learningOutcomes: ["kunne noe"],
    points: ["Et punkt."],
  }));

/** Tre forklaringsspørsmål med modellsvar for delkapittelet. */
const explanationQuestions = (number: string): DemoExplanationQuestion[] =>
  Array.from({ length: 3 }, (_, i) => ({
    id: `demo-${number}-f0${i + 1}`,
    text: `Forklar ${i + 1}.`,
    learningOutcomes: ["kunne noe"],
    points: ["Et punkt."],
  }));

/** En gyldig minstefil som testene av skjemaet endrer på. Kapittel 2 og 3 har bare gjennomgangen. */
function validDemo(): DemoData {
  return {
    schemaVersion: 4,
    course: { id: "demo-ibe430", code: "IBE430", name: "Virksomhetssystemer", learningOutcomes: "", examForm: "" },
    plan: { examDate: "2026-12-10", planStart: "2026-11-30", today: "2026-12-01" },
    chapters: [
      {
        number: 1,
        title: "Kapittel én",
        subchapters: [
          {
            id: "demo-1.1",
            number: "1.1",
            title: "En",
            summary: "Sammendrag.",
            themes: [{ id: "demo-1.1-t1" }, { id: "demo-1.1-t2" }],
            questions: Array.from({ length: 20 }, (_, i) => ({
              id: `demo-1.1-q${String(i + 1).padStart(2, "0")}`,
              themeId: i % 2 === 0 ? "demo-1.1-t1" : "demo-1.1-t2",
              question: `Spørsmål ${i + 1}?`,
              options: ["A", "B", "C", "D"],
              correctIndex: 0,
              explanation: "Fordi.",
            })),
            explanationQuestions: explanationQuestions("1.1"),
          },
        ],
        reviewQuestions: reviewQuestions(1),
      },
      { number: 2, title: "Kapittel to", subchapters: [], reviewQuestions: reviewQuestions(2) },
      { number: 3, title: "Kapittel tre", subchapters: [], reviewQuestions: reviewQuestions(3) },
    ],
  };
}

describe("buildDemoData", () => {
  it("tar med de klare delkapitlene i kapittel 1 og 2 og lister 2.2, 2.4, 3.1 og 3.2 med årsak", async () => {
    const data = await withChapters();
    const result = await build(data);
    expect(numbers(result.data)).toEqual(["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "2.1"]);
    expect(result.written).toBe(7);
    expect(result.reviewQuestions).toBe(13);
    expect(result.skipped.map((s) => [s.number, s.reason])).toEqual([
      ["2.2", demoMessages.notReady("mangler innhold")],
      ["2.4", demoMessages.notReady("mangler innhold")],
      ["3.1", demoMessages.notReady("mangler innhold")],
      ["3.2", demoMessages.notReady("mangler innhold")],
    ]);
    expect(result.data.course).toEqual({
      id: "demo-ibe430",
      code: "IBE430",
      name: "Virksomhetssystemer",
      learningOutcomes,
      examForm: "Skriftlig eksamen, 4 timer.",
    });
    expect(result.data.plan).toEqual({ examDate: "2026-12-10", planStart: "2026-11-30", today: "2026-12-01" });
    expect(result.data.plan).toEqual(DEMO_PLAN);
    expect(Object.keys(result.data)).toEqual(["schemaVersion", "course", "plan", "chapters"]);
    expect(validateDemoData(result.data).ok).toBe(true);
  });

  it("bruker siste klare sammendrag og bankens rekkefølge, med ID-er av strukturen", async () => {
    const data = await withChapters();
    const result = await build(data);
    const s11 = result.data.chapters[0].subchapters[0];
    const stored = data.summaryVersions.filter((v) => v.subchapterId === sub(data, "1.1").id).at(-1)!;
    expect(s11.summary).toBe(stored.text);
    expect(s11.id).toBe("demo-1.1");
    const bank = await data.listQuizBank(sub(data, "1.1").id);
    if (bank.status !== "ok") throw new Error("utilgjengelig");
    expect(s11.questions.map((q) => q.question)).toEqual(bank.value.map((q) => q.question));
    expect(s11.questions.map((q) => q.id).slice(0, 3)).toEqual(["demo-1.1-q01", "demo-1.1-q02", "demo-1.1-q03"]);
    // Temaene nummereres i rekkefølgen de først brukes.
    const firstUse = [...new Set(s11.questions.map((q) => q.themeId))];
    expect(s11.themes.map((t) => t.id)).toEqual(firstUse);
    expect(firstUse[0]).toBe("demo-1.1-t1");
  });

  it("tar med opptil 5 gjennomgangsspørsmål, de første etter plass, med siste modellsvar for kapittel 1–3", async () => {
    const data = await withChapters();
    const k1 = chapterNumber(data, 1);
    const all = await data.listReviewQuestions(k1.id);
    expect(all.status === "ok" && all.value.length).toBe(29);
    // En ny versjon av modellsvaret til spørsmål 2 gjelder.
    const second = data.reviewQuestions.find((q) => q.chapterId === k1.id && q.position === 2)!;
    const old = data.modelAnswers.find((m) => m.questionId === second.id)!;
    await data.addModelAnswer({ ...old, points: ["Ny versjon."] });

    const result = await build(data);
    expect(result.data.chapters.map((c) => [c.number, c.subchapters.length, c.reviewQuestions.length])).toEqual([
      [1, 6, 5],
      // Kapittel 2 har bare 3 etter at spørsmålene om SSB ble tatt ut 11.12.2026.
      [2, 1, 3],
      [3, 0, 5],
    ]);
    const [r1, r2] = result.data.chapters[0].reviewQuestions;
    expect(r1.id).toBe("demo-k1-r01");
    expect(r1.text).toBe(all.status === "ok" ? all.value[0].text : "");
    expect(r1.learningOutcomes.length).toBeGreaterThan(0);
    expect(r1.points.length).toBeGreaterThan(0);
    expect(r2.points).toEqual(["Ny versjon."]);
    expect(Object.keys(r1)).toEqual(["id", "text", "learningOutcomes", "points"]);
    expect(result.data.chapters[2].reviewQuestions.map((q) => q.id)).toEqual(
      [1, 2, 3, 4, 5].map((n) => `demo-k3-r0${n}`),
    );
  });

  it("tar med alle aktive forklaringsspørsmål per delkapittel i rekkefølge, uten hasher, modell eller kilde (5.6)", async () => {
    const data = await withChapters();
    const result = await build(data);
    expect(result.explanationQuestions).toBe(21);
    const s12 = result.data.chapters[0].subchapters[1];
    const listed = await data.listExplanationQuestions(sub(data, "1.2").id);
    if (listed.status !== "ok") throw new Error(listed.status);
    const active = listed.value.filter((q) => q.status === "aktiv");
    expect(active.length).toBe(3);
    expect(s12.explanationQuestions).toEqual(
      active.map((q, i) => ({
        id: `demo-1.2-f0${i + 1}`,
        text: q.text,
        learningOutcomes: q.learningOutcomes,
        points: q.points,
      })),
    );
    expect(Object.keys(s12.explanationQuestions[0])).toEqual(["id", "text", "learningOutcomes", "points"]);
    for (const s of result.data.chapters.flatMap((c) => c.subchapters)) {
      expect(s.explanationQuestions.length, s.number).toBe(3);
    }
  });

  it("tar bare med de aktive forklaringsspørsmålene når noen er trukket tilbake", async () => {
    const data = await withChapters();
    const s21 = sub(data, "2.1");
    const second = data.explanationQuestions.find((q) => q.subchapterId === s21.id && q.position === 2)!;
    Object.assign(second, { status: "trukket", retiredAt: "2026-12-05T00:00:00.000Z" });
    const result = await build(data);
    const demo21 = result.data.chapters[1].subchapters[0];
    expect(demo21.explanationQuestions.map((q) => q.id)).toEqual(["demo-2.1-f01", "demo-2.1-f02"]);
    expect(demo21.explanationQuestions.map((q) => q.text)).not.toContain(second.text);
    expect(result.explanationQuestions).toBe(20);
  });

  it("gir «explanationMissing» og skriver ingenting når et kapittel med delkapitler i demoen mangler forklaringsspørsmål", async () => {
    const data = await withChapters();
    const s21 = sub(data, "2.1");
    for (const q of data.explanationQuestions.filter((x) => x.subchapterId === s21.id)) {
      Object.assign(q, { status: "trukket", retiredAt: "2026-12-05T00:00:00.000Z" });
    }
    expect(await buildDemoData(data, "IBE430")).toEqual({ status: "explanationMissing", chapters: [2] });
    expect(demoMessages.explanationMissing([2])).toBe(
      "Kapittel 2 har delkapitler i demoen, men ingen aktive forklaringsspørsmål med modellsvar. Ingenting er skrevet.",
    );
  });

  it("krever ikke forklaringsspørsmål for kapittel 3 uten delkapitler i demoen", async () => {
    const data = await withChapters();
    const k3 = chapterNumber(data, 3);
    const k3subs = new Set(k3.subchapters.map((s) => s.id));
    data.explanationQuestions = data.explanationQuestions.filter((q) => !k3subs.has(q.subchapterId));
    const result = await build(data);
    expect(result.data.chapters[2]).toMatchObject({ number: 3, subchapters: [] });
    expect(result.data.chapters[2].reviewQuestions.length).toBe(5);
  });

  it("gir «unavailable» når forklaringsspørsmålene ikke kan leses", async () => {
    const data = await withChapters();
    data.explanationReadsDown = true;
    expect(await buildDemoData(data, "IBE430")).toEqual({ status: "unavailable" });
  });

  it("sier hvor mange delkapitler, gjennomgangsspørsmål og forklaringsspørsmål som er skrevet", () => {
    expect(demoMessages.written(7, "demo-data/demo.json", 15)).toBe(
      "Skrev 7 delkapitler og 15 gjennomgangsspørsmål til demo-data/demo.json.",
    );
    expect(demoMessages.written(7, "demo-data/demo.json", 15, 21)).toBe(
      "Skrev 7 delkapitler, 15 gjennomgangsspørsmål og 21 forklaringsspørsmål til demo-data/demo.json.",
    );
    expect(demoMessages.written(1, "demo-data/demo.json")).toBe("Skrev 1 delkapittel til demo-data/demo.json.");
  });

  it("gir «reviewMissing» og skriver ingenting når kapittel 3 mangler modellsvar", async () => {
    const data = await setup();
    await importFile(data, 1, kapittel1, innhold1);
    await importFile(data, 2, kapittel2, innhold2);
    await importFile(data, 3, kapittel3);
    const result = await buildDemoData(data, "IBE430");
    expect(result).toEqual({ status: "reviewMissing", errors: ["kapittel 3: mangler modellsvar til spørsmål 1, 2, 3, 4, 5"] });
    expect(demoMessages.reviewMissing).toBe(
      "Kapittel 1, 2, 3 må hvert ha minst ett gjennomgangsspørsmål med modellsvar. Ingenting er skrevet.",
    );
  });

  it("gir «reviewMissing» når kapittel 3 ikke finnes, og tar med kapittel 2 med bare ett spørsmål", async () => {
    const data = await setup();
    await importFile(data, 1, kapittel1, innhold1);
    await importFile(data, 2, kapittel2, innhold2);
    expect(await buildDemoData(data, "IBE430")).toEqual({
      status: "reviewMissing",
      errors: ["kapittel 3: finnes ikke i emnet"],
    });
    await importFile(data, 3, kapittel3, innhold3);
    const k2 = chapterNumber(data, 2);
    const k2Questions = data.reviewQuestions.filter((q) => q.chapterId === k2.id);
    // Ett aktivt spørsmål holder.
    for (const q of k2Questions.slice(1)) q.status = "trukket";
    const one = await buildDemoData(data, "IBE430");
    if (one.status !== "ok") throw new Error(one.status);
    expect(one.data.chapters[1].reviewQuestions.map((q) => q.id)).toEqual(["demo-k2-r01"]);
  });

  it("gir «reviewMissing» når kapittel 2 ikke har noen spørsmål fra notatfila", async () => {
    const data = await setup();
    await importFile(data, 1, kapittel1, innhold1);
    await importFile(data, 2, kapittel2, innhold2);
    await importFile(data, 3, kapittel3, innhold3);
    const k2 = chapterNumber(data, 2);
    for (const q of data.reviewQuestions.filter((x) => x.chapterId === k2.id)) q.status = "trukket";
    expect(await buildDemoData(data, "IBE430")).toEqual({
      status: "reviewMissing",
      errors: ["kapittel 2: har ingen gjennomgangsspørsmål fra notatfila"],
    });
  });

  it("tar ikke med KI-lagde gjennomgangsspørsmål", async () => {
    const data = await withChapters();
    const k3 = chapterNumber(data, 3);
    for (const q of data.reviewQuestions.filter((x) => x.chapterId === k3.id)) q.source = "ki";
    expect(await buildDemoData(data, "IBE430")).toEqual({
      status: "reviewMissing",
      errors: ["kapittel 3: har ingen gjennomgangsspørsmål fra notatfila"],
    });
  });

  it("har ingen ID-er, notater, hasher eller tidspunkter fra datakilden", async () => {
    const data = await withChapters();
    const json = serializeDemoData((await build(data)).data);
    const dbIds = [
      ...data.courses.map((c) => c.id),
      ...data.chapters.flatMap((c) => [c.id, ...c.subchapters.map((s) => s.id)]),
      ...data.themes.map((t) => t.id),
      ...data.quizQuestions.map((q) => q.id),
      ...data.reviewQuestions.map((q) => q.id),
      ...data.modelAnswers.map((m) => m.id),
      ...data.explanationQuestions.map((q) => q.id),
    ];
    for (const id of dbIds) expect(json).not.toContain(`"${id}"`);
    for (const key of [
      "noteText",
      "learningGoals",
      "keyConcepts",
      "inputHash",
      "createdAt",
      "modelId",
      "promptVersion",
      "status",
      "source",
      "position",
    ]) {
      expect(json).not.toContain(`"${key}"`);
    }
    expect(json).not.toContain(data.summaryVersions[0].inputHash);
  });

  it("hopper over et delkapittel med 19 aktive spørsmål", async () => {
    const data = await withChapters();
    data.quizQuestions.find((q) => q.subchapterId === sub(data, "1.3").id)!.status = "trukket";
    const result = await build(data);
    expect(numbers(result.data)).not.toContain("1.3");
    expect(result.skipped).toContainEqual({ number: "1.3", title: sub(data, "1.3").title, reason: "færre enn 20 spørsmål" });
  });

  it("hopper over et delkapittel der et tema har bare ett aktivt spørsmål", async () => {
    const data = await withChapters();
    await addBank(data, "1.2", [...Array.from({ length: 19 }, () => "Alfa"), "Beta"]);
    const result = await build(data);
    expect(numbers(result.data)).not.toContain("1.2");
    expect(result.skipped).toContainEqual({
      number: "1.2",
      title: sub(data, "1.2").title,
      reason: "temaet har færre enn 2 spørsmål",
    });
  });

  it("tar ikke med kapittel 5, selv når et delkapittel der er klart", async () => {
    const data = await withChapters();
    await importFile(data, 5, kapittel5);
    await makeReady(data, "5.1");
    const result = await build(data);
    expect(result.data.chapters.map((c) => c.number)).toEqual([1, 2, 3]);
    expect(result.skipped.map((s) => s.number)).toEqual(["2.2", "2.4", "3.1", "3.2"]);
  });

  it("tar ikke med kapitler uten klare delkapitler", async () => {
    const data = await setup();
    await importFile(data, 2, kapittel2, innhold2);
    data.quizQuestions.find((q) => q.subchapterId === sub(data, "2.1").id)!.status = "trukket";
    await importFile(data, 5, kapittel5);
    await makeReady(data, "5.1");
    expect(await buildDemoData(data, "IBE430")).toMatchObject({ status: "noReadySubchapters" });
  });

  it("gir «noReadySubchapters» når ingenting er klart", async () => {
    const data = await setup();
    await importFile(data, 1, kapittel1);
    const result = await buildDemoData(data, "IBE430");
    expect(result.status).toBe("noReadySubchapters");
    if (result.status !== "noReadySubchapters") return;
    expect(result.skipped.map((s) => s.reason)).toEqual(Array(6).fill(demoMessages.notReady("mangler innhold")));
  });

  it("gir «invalid» med stien til feltet når en klar bank har et tomt alternativ", async () => {
    const data = await withChapters();
    const s12 = sub(data, "1.2");
    const latest = data.questionBankVersions.filter((v) => v.subchapterId === s12.id).at(-1)!;
    data.quizQuestions.find((q) => q.bankVersionId === latest.id)!.options[1] = "";
    expect(await buildDemoData(data, "IBE430")).toEqual({
      status: "invalid",
      errors: ["chapters[0].subchapters[1].questions[0].options[1]: skal ikke være tom"],
    });
  });

  it("gir «courseNotFound» når eieren ikke har emnet", async () => {
    const data = new MemoryDataSource();
    expect(await buildDemoData(data, "IBE430")).toEqual({ status: "courseNotFound", courseCode: "IBE430" });
  });

  it("gir «unavailable» når datakilden svikter", async () => {
    const data = await withChapters();
    data.down = true;
    expect(await buildDemoData(data, "IBE430")).toEqual({ status: "unavailable" });
    data.down = false;
    data.quizReadsDown = true;
    expect(await buildDemoData(data, "IBE430")).toEqual({ status: "unavailable" });
  });

  it("gir byte for byte samme fil ved ny kjøring", async () => {
    const data = await withChapters();
    const first = serializeDemoData((await build(data)).data);
    const second = serializeDemoData((await build(data)).data);
    expect(second).toBe(first);
    expect(first.endsWith("}\n")).toBe(true);
    expect(first.split("\n")[1]).toBe('  "schemaVersion": 4,');
  });
});

describe("validateDemoData", () => {
  it("godtar en gyldig fil", () => {
    expect(validateDemoData(validDemo())).toEqual({ ok: true, value: validDemo() });
  });

  it("avviser ukjente felt med stien til feltet", () => {
    const withNote = validDemo() as unknown as { chapters: { subchapters: Record<string, unknown>[] }[] };
    withNote.chapters[0].subchapters[0].noteText = "notat";
    expect(validateDemoData(withNote)).toEqual({
      ok: false,
      errors: ["chapters[0].subchapters[0].noteText: ukjent felt"],
    });
    const withEmail = { ...validDemo(), ownerEmail: "eier@example.com" };
    expect(validateDemoData(withEmail)).toEqual({ ok: false, errors: ["demo.ownerEmail: ukjent felt"] });
  });

  it("avviser manglende felt, feil typer og ugyldige verdier", () => {
    const demo = validDemo();
    const q = demo.chapters[0].subchapters[0].questions[0] as Record<string, unknown>;
    q.correctIndex = 4;
    q.options = ["A", "B", "C"];
    delete q.explanation;
    (demo as Record<string, unknown>).schemaVersion = 1;
    demo.chapters[0].subchapters[0].title = " ";
    const result = validateDemoData(demo);
    expect(result).toEqual({
      ok: false,
      errors: [
        "schemaVersion: skal være 4",
        "chapters[0].subchapters[0].title: skal ikke være tom",
        "chapters[0].subchapters[0].questions[0].explanation: mangler",
        "chapters[0].subchapters[0].questions[0].options: skal ha fire alternativer",
        "chapters[0].subchapters[0].questions[0].correctIndex: skal være 0, 1, 2 eller 3",
      ],
    });
    expect(validateDemoData(null)).toEqual({ ok: false, errors: ["demo: skal være et objekt"] });
  });

  it("avviser en fil uten planinndata", () => {
    const withoutPlan: Partial<DemoData> = validDemo();
    delete withoutPlan.plan;
    expect(validateDemoData(withoutPlan)).toEqual({ ok: false, errors: ["demo.plan: mangler"] });
    expect(validateDemoData({ ...validDemo(), plan: { ...DEMO_PLAN, extra: "x" } })).toEqual({
      ok: false,
      errors: ["plan.extra: ukjent felt"],
    });
  });

  it("avviser ugyldige datoer i planinndataene med stien til feltet", () => {
    const withPlan = (plan: Record<string, unknown>) => validateDemoData({ ...validDemo(), plan: { ...DEMO_PLAN, ...plan } });
    expect(withPlan({ today: "2026-13-01", planStart: 5 })).toEqual({
      ok: false,
      errors: ["plan.planStart: skal være tekst", "plan.today: skal være en gyldig dato (ÅÅÅÅ-MM-DD)"],
    });
    expect(withPlan({ planStart: "2026-12-10" })).toEqual({
      ok: false,
      errors: ["plan.examDate: Eksamensdatoen må være etter planstart."],
    });
    expect(withPlan({ today: "2026-11-29" })).toEqual({ ok: false, errors: ["plan.today: skal ikke være før planstart"] });
    expect(withPlan({ today: "2026-12-10" })).toEqual({ ok: false, errors: ["plan.today: skal være før eksamensdatoen"] });
    expect(withPlan({ today: "2026-11-30" }).ok).toBe(true);
    expect(withPlan({ examDate: "10.12.2026" })).toEqual({
      ok: false,
      errors: ["plan.examDate: skal være en gyldig dato (ÅÅÅÅ-MM-DD)"],
    });
    // Lørdag til mandag har ingen studiedager.
    expect(withPlan({ planStart: "2026-12-05", today: "2026-12-05", examDate: "2026-12-07" })).toEqual({
      ok: false,
      errors: [`plan.examDate: ${studyPlanMessages.noStudyDays}`],
    });
  });

  it("avviser planinndata som ikke er et objekt", () => {
    for (const plan of [null, "2026-12-01", [DEMO_PLAN]]) {
      expect(validateDemoData({ ...validDemo(), plan })).toEqual({ ok: false, errors: ["plan: skal være et objekt"] });
    }
  });

  it("avviser et kapittel utenfor kapittel 1–4", () => {
    const demo = validDemo();
    demo.chapters.push(structuredClone(demo.chapters[0]));
    demo.chapters.splice(0, 1);
    demo.chapters[2].reviewQuestions = [];
    demo.chapters[2].number = 5;
    demo.chapters[2].subchapters[0].number = "5.1";
    demo.chapters[2].subchapters[0].id = "demo-5.1";
    demo.chapters[2].subchapters[0].themes = [{ id: "demo-5.1-t1" }, { id: "demo-5.1-t2" }];
    demo.chapters[2].subchapters[0].questions.forEach((q, i) => {
      q.id = `demo-5.1-q${String(i + 1).padStart(2, "0")}`;
      q.themeId = i % 2 === 0 ? "demo-5.1-t1" : "demo-5.1-t2";
    });
    demo.chapters[2].subchapters[0].explanationQuestions = explanationQuestions("5.1");
    expect(validateDemoData(demo)).toEqual({
      ok: false,
      errors: [
        "chapters: mangler kapittel 1, som skal ha gjennomgangsspørsmål med modellsvar",
        "chapters[2].number: skal være et av kapitlene 1, 2, 3, 4",
      ],
    });
  });

  it("avviser feil antall gjennomgangsspørsmål, ID-er som ikke følger strukturen og modellsvar uten punkter", () => {
    const demo = validDemo();
    demo.chapters[0].reviewQuestions = [];
    demo.chapters[1].reviewQuestions.push({ ...demo.chapters[1].reviewQuestions[0], id: "demo-k2-r06" });
    demo.chapters[2].reviewQuestions[1].id = "demo-k2-r02";
    demo.chapters[2].reviewQuestions[3].points = [];
    demo.chapters[2].reviewQuestions[2].learningOutcomes = [];
    demo.chapters[2].reviewQuestions[4].learningOutcomes = [" "];
    demo.chapters.push({ number: 4, title: "Kapittel fire", subchapters: [], reviewQuestions: reviewQuestions(4) });
    expect(validateDemoData(demo)).toEqual({
      ok: false,
      errors: [
        "chapters[0].reviewQuestions: har 0 gjennomgangsspørsmål, skal ha 1–5",
        "chapters[1].reviewQuestions: har 6 gjennomgangsspørsmål, skal ha 1–5",
        "chapters[2].reviewQuestions[1].id: skal være «demo-k3-r02»",
        "chapters[2].reviewQuestions[2].learningOutcomes: skal ha minst ett læringsutbytte fra modellsvaret",
        "chapters[2].reviewQuestions[3].points: skal ha minst ett punkt fra modellsvaret",
        "chapters[2].reviewQuestions[4].learningOutcomes[0]: skal ikke være tom",
        "chapters[3].reviewQuestions: har 5 gjennomgangsspørsmål, skal ha 0",
      ],
    });
  });

  it("avviser et kapittel uten delkapitler og uten gjennomgangsspørsmål, og en fil uten kapittel 3", () => {
    const demo = validDemo();
    demo.chapters.pop();
    demo.chapters.push({ number: 4, title: "Kapittel fire", subchapters: [], reviewQuestions: [] });
    expect(validateDemoData(demo)).toEqual({
      ok: false,
      errors: [
        "chapters: mangler kapittel 3, som skal ha gjennomgangsspørsmål med modellsvar",
        "chapters[2].subchapters: skal ha minst ett delkapittel når kapittelet ikke har gjennomgangsspørsmål",
      ],
    });
    const withSource = validDemo() as unknown as { chapters: { reviewQuestions: Record<string, unknown>[] }[] };
    withSource.chapters[0].reviewQuestions[0].source = "ki";
    expect(validateDemoData(withSource)).toEqual({
      ok: false,
      errors: ["chapters[0].reviewQuestions[0].source: ukjent felt"],
    });
  });

  it("avviser forklaringsspørsmål med feil ID, ukjente felt eller modellsvar uten punkter (5.6)", () => {
    const demo = validDemo();
    const [f1, f2, f3] = demo.chapters[0].subchapters[0].explanationQuestions;
    f1.id = "demo-1.1-f02";
    f2.points = [];
    (f3 as Record<string, unknown>).modelId = "claude";
    expect(validateDemoData(demo)).toEqual({
      ok: false,
      errors: [
        "chapters[0].subchapters[0].explanationQuestions[0].id: skal være «demo-1.1-f01»",
        "chapters[0].subchapters[0].explanationQuestions[1].points: skal ha minst ett punkt fra modellsvaret",
        "chapters[0].subchapters[0].explanationQuestions[2].modelId: ukjent felt",
      ],
    });
    const without = validDemo() as unknown as { chapters: { subchapters: Record<string, unknown>[] }[] };
    delete without.chapters[0].subchapters[0].explanationQuestions;
    expect(validateDemoData(without)).toEqual({
      ok: false,
      errors: ["chapters[0].subchapters[0].explanationQuestions: mangler"],
    });
  });

  it("avviser et kapittel blant 1–3 med delkapitler uten forklaringsspørsmål, men godtar kapittel 4 uten (5.6)", () => {
    const demo = validDemo();
    demo.chapters[0].subchapters[0].explanationQuestions = [];
    expect(validateDemoData(demo)).toEqual({
      ok: false,
      errors: ["chapters[0].subchapters: skal ha minst ett forklaringsspørsmål med modellsvar når kapittelet har delkapitler"],
    });
    const withFour = validDemo();
    const four = structuredClone(withFour.chapters[0].subchapters[0]);
    four.number = "4.1";
    four.id = "demo-4.1";
    four.themes = [{ id: "demo-4.1-t1" }, { id: "demo-4.1-t2" }];
    four.questions.forEach((q, i) => {
      q.id = `demo-4.1-q${String(i + 1).padStart(2, "0")}`;
      q.themeId = i % 2 === 0 ? "demo-4.1-t1" : "demo-4.1-t2";
    });
    four.explanationQuestions = [];
    withFour.chapters.push({ number: 4, title: "Kapittel fire", subchapters: [four], reviewQuestions: [] });
    expect(validateDemoData(withFour).ok).toBe(true);
  });

  it("avviser ID-er som ikke er laget av strukturen", () => {
    const demo = validDemo();
    demo.course.id = "c1";
    demo.chapters[0].subchapters[0].questions[1].id = "8f14e45f-ceea-467f-a0e6-1c3f5f8b7d21";
    const result = validateDemoData(demo);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual([
      "course.id: skal være «demo-ibe430»",
      "chapters[0].subchapters[0].questions[1].id: skal være «demo-1.1-q02»",
    ]);
  });

  it("avviser færre enn 20 spørsmål, et tema med færre enn 2 og et ukjent tema", () => {
    const demo = validDemo();
    const s = demo.chapters[0].subchapters[0];
    s.questions.pop();
    s.questions.forEach((q, i) => (q.themeId = i === 0 ? "demo-1.1-t2" : "demo-1.1-t1"));
    s.questions[0].themeId = "demo-1.1-t1";
    s.questions[1].themeId = "demo-1.1-t2";
    s.questions[2].themeId = "demo-1.1-t3";
    const result = validateDemoData(demo);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual([
      "chapters[0].subchapters[0].questions: har 19 spørsmål, færre enn 20",
      "chapters[0].subchapters[0].questions[2].themeId: finnes ikke i themes",
      "chapters[0].subchapters[0].themes: temaet demo-1.1-t2 har 1 spørsmål, færre enn 2",
    ]);
  });

  it("avviser feil rekkefølge på kapitler og temaer, og delkapitler i feil kapittel", () => {
    const demo = validDemo();
    const second = structuredClone(demo.chapters[0]);
    demo.chapters.unshift({ ...second, number: 2, reviewQuestions: reviewQuestions(2) });
    demo.chapters[1].subchapters[0].themes.reverse();
    const result = validateDemoData(demo);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual(
      expect.arrayContaining([
        "chapters[0].subchapters[0].number: skal være «2.m»",
        "chapters[1].number: kapitlene skal stå i stigende rekkefølge uten duplikater",
        "chapters[1].subchapters[0].themes[0].id: skal være «demo-1.1-t1»",
      ]),
    );
  });
});
