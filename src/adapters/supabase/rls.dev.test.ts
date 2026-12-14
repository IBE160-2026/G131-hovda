// Sjekker RLS og GRANT for courses, user_settings, chapters, subchapters, summary_versions,
// question_bank_versions, themes, quiz_questions, sessions, quizzes, quiz_items, subchapter_completions,
// question_reports, summary_reports, study_plans, review_questions, chapter_reviews,
// chapter_review_skips, written_answers, review_model_answers, explanation_questions,
// explanation_practices og explanation_answers mot Supabase-prosjektet dev (AD-10),
// og quizmetodene, gjennomgangsmetodene, selvvurderingen og treningen på forklaring i adapteren med
// testkontoens egne data. Sjekker også importens vei med service role-nøkkelen (GRANT til service_role).
// Kjøres bare med `npm run test:dev`. Krever en testkonto i dev som ikke er eieren:
// RLS_TEST_EMAIL og RLS_TEST_PASSWORD i .env.local, i tillegg til Supabase-nøklene. Gjennomgangen
// trenger gjennomgangsspørsmål, som bare importen kan lage, så den testen bruker også
// SUPABASE_SERVICE_ROLE_KEY for dev, i .env.local eller i .env.dev.local. Testen av importens vei
// leser nøkkelen fra .env.dev.local, som importen.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  answerExplanationQuestion,
  assessExplanationAnswer,
  getExplanationPractice,
  startExplanationPractice,
} from "@/application/explanationPractice";
import { SupabaseDataSource } from "./dataSource";

// Nøklene importen bruker mot dev, som reserve når .env.local mangler service-nøkkelen.
const importEnvFile = join(process.cwd(), ".env.dev.local");
const importEnv: Record<string, string | undefined> = existsSync(importEnvFile)
  ? parseEnv(readFileSync(importEnvFile, "utf8"))
  : {};

function required(name: string): string {
  const value = process.env[name] || importEnv[name];
  if (!value) throw new Error(`Mangler ${name} i .env.local. Se README og .env.example.`);
  return value;
}

const url = required("NEXT_PUBLIC_SUPABASE_URL");
const anonKey = required("NEXT_PUBLIC_SUPABASE_ANON_KEY");

/** Service role-klienten for dev, med nøklene fra .env.dev.local som importen. */
function serviceClient(): SupabaseClient {
  const env = parseEnv(readFileSync(".env.dev.local", "utf8"));
  if (env.NEXT_PUBLIC_SUPABASE_URL !== url) throw new Error(".env.dev.local og .env.local peker på ulike prosjekter.");
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key) throw new Error("Mangler SUPABASE_SERVICE_ROLE_KEY i .env.dev.local. Se README og .env.example.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function newClient(): SupabaseClient {
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

describe("RLS i dev", () => {
  const testUser = newClient();
  let testUserId = "";
  const createdIds: string[] = [];

  beforeAll(async () => {
    const { data, error } = await testUser.auth.signInWithPassword({
      email: required("RLS_TEST_EMAIL"),
      password: required("RLS_TEST_PASSWORD"),
    });
    if (error || !data.user) throw new Error(`Testkontoen kom ikke inn: ${error?.message}`);
    testUserId = data.user.id;
  });

  afterAll(async () => {
    if (createdIds.length > 0) await testUser.from("courses").delete().in("id", createdIds);
    await testUser.auth.signOut();
  });

  it("gir testkontoen ingen av eierens emner", async () => {
    const { data, error } = await testUser.from("courses").select("id, owner_id");
    expect(error).toBeNull();
    expect(data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
  });

  it("gir testkontoen ingen av eierens innstillinger", async () => {
    const { data, error } = await testUser.from("user_settings").select("owner_id");
    expect(error).toBeNull();
    expect(data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
  });

  it("lar testkontoen lage og se sitt eget emne, med seg selv som eier", async () => {
    const code = `RLS${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const { data, error } = await testUser
      .from("courses")
      .insert({ code, name: "RLS-test" })
      .select("id, owner_id")
      .single();
    expect(error).toBeNull();
    createdIds.push(data!.id);
    expect(data!.owner_id).toBe(testUserId);

    const { data: seen } = await testUser.from("courses").select("id").eq("id", data!.id);
    expect(seen).toHaveLength(1);
  });

  it("stopper et emne med en annen eier", async () => {
    const { error } = await testUser
      .from("courses")
      .insert({ owner_id: "00000000-0000-0000-0000-000000000000", code: "RLSANNEN", name: "x" });
    expect(error?.code).toBe("42501");
  });

  it("stopper samme kode med andre store/små bokstaver", async () => {
    const code = `DUP${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const first = await testUser.from("courses").insert({ code, name: "a" }).select("id").single();
    expect(first.error).toBeNull();
    createdIds.push(first.data!.id);
    const second = await testUser
      .from("courses")
      .insert({ code: code.toLowerCase(), name: "b" })
      .select("id");
    for (const row of second.data ?? []) createdIds.push(row.id);
    expect(second.error?.code).toBe("23505");
  });

  it("tømmer aktivt emne, men beholder innstillingene, når emnet slettes", async () => {
    const code = `DEL${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const created = await testUser.from("courses").insert({ code, name: "Slettes" }).select("id").single();
    expect(created.error).toBeNull();
    const id = created.data!.id;
    createdIds.push(id);

    const upsert = await testUser
      .from("user_settings")
      .upsert({ owner_id: testUserId, active_course_id: id }, { onConflict: "owner_id" });
    expect(upsert.error).toBeNull();

    const deleted = await testUser.from("courses").delete().eq("id", id);
    expect(deleted.error).toBeNull();

    const settings = await testUser
      .from("user_settings")
      .select("owner_id, active_course_id")
      .eq("owner_id", testUserId);
    expect(settings.error).toBeNull();
    expect(settings.data).toEqual([{ owner_id: testUserId, active_course_id: null }]);
  });

  it("gir testkontoen ingen av eierens kapitler eller delkapitler", async () => {
    const chapters = await testUser.from("chapters").select("id, owner_id");
    const subchapters = await testUser.from("subchapters").select("id, owner_id");
    expect(chapters.error).toBeNull();
    expect(subchapters.error).toBeNull();
    expect(chapters.data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
    expect(subchapters.data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
  });

  it("stopper et kapittel med en annen eier", async () => {
    const { error } = await testUser.from("chapters").insert({
      owner_id: "00000000-0000-0000-0000-000000000000",
      course_id: "00000000-0000-0000-0000-000000000000",
      number: 1,
      title: "x",
    });
    expect(error?.code).toBe("42501");
  });

  it("gir testkontoen ingen av eierens sammendragsversjoner", async () => {
    const { data, error } = await testUser.from("summary_versions").select("id, owner_id");
    expect(error).toBeNull();
    expect(data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
  });

  it("stopper en sammendragsversjon med en annen eier", async () => {
    const { error } = await testUser.from("summary_versions").insert({
      owner_id: "00000000-0000-0000-0000-000000000000",
      subchapter_id: "00000000-0000-0000-0000-000000000000",
      status: "klart",
      text: "x",
      model_id: "anthropic.claude-sonnet-5-5",
      prompt_version: "summary.v1",
      input_hash: "h",
    });
    expect(error?.code).toBe("42501");
  });

  it("gir testkontoen ingen av eierens bankversjoner, temaer eller quizspørsmål", async () => {
    for (const table of ["question_bank_versions", "themes", "quiz_questions"]) {
      const { data, error } = await testUser.from(table).select("id, owner_id");
      expect(error).toBeNull();
      expect(data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
    }
  });

  it("stopper en bankversjon og et tema med en annen eier", async () => {
    const other = "00000000-0000-0000-0000-000000000000";
    const version = await testUser.from("question_bank_versions").insert({
      owner_id: other,
      subchapter_id: other,
      status: "lages",
      model_id: "claude-code/test",
      prompt_version: "innhold.v2",
      input_hash: "h",
      content_hash: "c",
    });
    expect(version.error?.code).toBe("42501");
    const theme = await testUser.from("themes").insert({ owner_id: other, subchapter_id: other, name: "Tema" });
    expect(theme.error?.code).toBe("42501");
    const question = await testUser.from("quiz_questions").insert({
      owner_id: other,
      subchapter_id: other,
      bank_version_id: other,
      theme_id: other,
      position: 1,
      question: "Hva?",
      options: ["A", "B", "C", "D"],
      correct_index: 0,
      explanation: "Fordi.",
    });
    expect(question.error?.code).toBe("42501");
  });

  it("gir testkontoen ingen av eierens økter, quizer eller quizelementer", async () => {
    for (const table of ["sessions", "quizzes", "quiz_items"]) {
      const { data, error } = await testUser.from(table).select("id, owner_id");
      expect(error).toBeNull();
      expect(data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
    }
  });

  it("stopper en økt, en quiz og et quizelement med en annen eier", async () => {
    const other = "00000000-0000-0000-0000-000000000000";
    const session = await testUser.from("sessions").insert({ owner_id: other });
    expect(session.error?.code).toBe("42501");
    const quiz = await testUser.from("quizzes").insert({ owner_id: other, session_id: other, subchapter_id: other });
    expect(quiz.error?.code).toBe("42501");
    const item = await testUser
      .from("quiz_items")
      .insert({ owner_id: other, quiz_id: other, position: 1, question_id: other });
    expect(item.error?.code).toBe("42501");
  });

  it("tar en quiz gjennom adapteren med testkontoens egne data", async () => {
    const code = `QZ${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Quiztest" }).select("id").single();
    expect(course.error).toBeNull();
    createdIds.push(course.data!.id);
    const chapter = await testUser
      .from("chapters")
      .insert({ course_id: course.data!.id, number: 1, title: "Kapittel" })
      .select("id")
      .single();
    expect(chapter.error).toBeNull();
    const sub = await testUser
      .from("subchapters")
      .insert({ chapter_id: chapter.data!.id, number: "1.1", position: 1, title: "Del", note_text: "Notat" })
      .select("id")
      .single();
    expect(sub.error).toBeNull();
    const subchapterId = sub.data!.id;

    const data = new SupabaseDataSource(testUser, testUserId);
    const bank = await data.addQuestionBank({
      subchapterId,
      modelId: "claude-code/test",
      promptVersion: "innhold.v2",
      inputHash: "h",
      contentHash: "c",
      themes: ["Alfa", "Beta"],
      questions: Array.from({ length: 12 }, (_, i) => ({
        question: `Spørsmål ${i + 1}?`,
        options: ["A", "B", "C", "D"],
        correctIndex: 1,
        explanation: "Fordi.",
        theme: i < 6 ? "Alfa" : "Beta",
        sourceNumber: null,
        originalText: null,
      })),
    });
    expect(bank.status).toBe("ok");

    const questions = await data.listQuizBank(subchapterId);
    if (questions.status !== "ok") throw new Error("banken kunne ikke leses");
    expect(questions.value).toHaveLength(12);

    const sessionsBefore = await testUser.from("sessions").select("id").eq("owner_id", testUserId);
    const created = await data.createQuiz({ subchapterId, questionIds: questions.value.slice(0, 10).map((q) => q.id) });
    if (created.status !== "ok") throw new Error(`quizen ble ikke laget: ${created.status}`);
    const quiz = created.value;
    expect(quiz.items.map((i) => i.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(quiz.items[0].question).toEqual(questions.value[0]);
    expect(await data.createQuiz({ subchapterId, questionIds: [questions.value[0].id] })).toEqual({ status: "duplicate" });
    // create_quiz er én transaksjon: den mislykkede starten etterlot ingen økt.
    const sessions = await testUser.from("sessions").select("id").eq("owner_id", testUserId);
    expect(sessions.data?.map((s) => s.id).sort()).toEqual(
      [...(sessionsBefore.data ?? []).map((s) => s.id), quiz.sessionId].sort(),
    );
    // Uinnloggede kan ikke kalle funksjonene.
    const anonCall = await newClient().rpc("create_quiz", { p_subchapter_id: subchapterId, p_question_ids: [] });
    expect(anonCall.error?.code).toBe("42501");

    expect(await data.answerQuizItem(quiz.items[0].id, 0, false)).toEqual({ status: "ok", value: true });
    expect(await data.answerQuizItem(quiz.items[0].id, 1, true)).toEqual({ status: "ok", value: false });
    // Svaret er fryst også for en direkte endring.
    const changedItem = await testUser.from("quiz_items").update({ correct: true }).eq("id", quiz.items[0].id);
    expect(changedItem.error?.code).toBe("23514");
    expect(await data.replaceQuizItem(quiz.items[9].id, questions.value[10].id)).toEqual({ status: "ok", value: true });
    expect(await data.replaceQuizItem(quiz.items[0].id, questions.value[11].id)).toEqual({ status: "ok", value: false });

    const listed = await data.listQuizzes(subchapterId);
    if (listed.status !== "ok") throw new Error("quizene kunne ikke leses");
    const items = listed.value[0].items;
    expect(items.filter((i) => i.position === 10).map((i) => [i.status, i.question.id])).toEqual([
      ["erstattet", questions.value[9].id],
      ["aktiv", questions.value[10].id],
    ]);
    expect(items[0]).toMatchObject({ chosenIndex: 0, correct: false, answeredAt: expect.any(String) });

    expect(await data.saveQuizResult(quiz.id, { correctCount: 7, carryThemeId: null, completes: false })).toEqual({
      status: "ok",
      value: true,
    });
    expect(await data.saveQuizResult(quiz.id, { correctCount: 10, carryThemeId: null, completes: true })).toEqual({
      status: "ok",
      value: false,
    });
    // Under 80 %: ingen avkrysning, heller ikke av det andre kallet, som ikke endret noe.
    expect(await data.listCompletions([subchapterId])).toEqual({ status: "ok", value: [] });
    // Resultatet er fryst også for en direkte endring.
    const changed = await testUser.from("quizzes").update({ correct_count: 10 }).eq("id", quiz.id);
    expect(changed.error?.code).toBe("23514");
    const finished = await data.listQuizzes(subchapterId);
    if (finished.status !== "ok") throw new Error("quizene kunne ikke leses");
    expect(finished.value[0]).toMatchObject({ status: "ferdig", correctCount: 7, total: 10 });

    await testUser.from("sessions").delete().eq("id", quiz.sessionId);
  });

  it("gir testkontoen ingen av eierens avkrysninger", async () => {
    const { data, error } = await testUser.from("subchapter_completions").select("id, owner_id");
    expect(error).toBeNull();
    expect(data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
  });

  it("stopper en avkrysning med en annen eier", async () => {
    const other = "00000000-0000-0000-0000-000000000000";
    const { error } = await testUser
      .from("subchapter_completions")
      .insert({ owner_id: other, subchapter_id: other, quiz_id: other });
    expect(error?.code).toBe("42501");
  });

  it("krysser av med finish_quiz, lar avkrysningen stå og sletter den bare med emnet", async () => {
    const code = `FQ${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Avkrysning" }).select("id").single();
    expect(course.error).toBeNull();
    const courseId = course.data!.id;
    createdIds.push(courseId);
    const chapter = await testUser
      .from("chapters")
      .insert({ course_id: courseId, number: 1, title: "Kapittel" })
      .select("id")
      .single();
    expect(chapter.error).toBeNull();
    const sub = await testUser
      .from("subchapters")
      .insert({ chapter_id: chapter.data!.id, number: "1.1", position: 1, title: "Del", note_text: "Notat" })
      .select("id")
      .single();
    expect(sub.error).toBeNull();
    const subchapterId = sub.data!.id;

    const data = new SupabaseDataSource(testUser, testUserId);
    const bank = await data.addQuestionBank({
      subchapterId,
      modelId: "claude-code/test",
      promptVersion: "innhold.v2",
      inputHash: "h",
      contentHash: "c",
      themes: ["Alfa"],
      questions: Array.from({ length: 10 }, (_, i) => ({
        question: `Spørsmål ${i + 1}?`,
        options: ["A", "B", "C", "D"],
        correctIndex: 0,
        explanation: "Fordi.",
        theme: "Alfa",
        sourceNumber: null,
        originalText: null,
      })),
    });
    expect(bank.status).toBe("ok");
    const questions = await data.listQuizBank(subchapterId);
    if (questions.status !== "ok") throw new Error("banken kunne ikke leses");
    const questionIds = questions.value.map((q) => q.id);

    // Første quiz: 8 av 10 krysser av, med quizens id.
    const first = await data.createQuiz({ subchapterId, questionIds });
    if (first.status !== "ok") throw new Error(`quizen ble ikke laget: ${first.status}`);
    expect(await data.saveQuizResult(first.value.id, { correctCount: 8, carryThemeId: null, completes: true })).toEqual({
      status: "ok",
      value: true,
    });
    const completed = await data.listCompletions([subchapterId]);
    if (completed.status !== "ok") throw new Error("avkrysningene kunne ikke leses");
    expect(completed.value).toEqual([{ subchapterId, quizId: first.value.id, completedAt: expect.any(String) }]);
    const quizRow = await testUser.from("quizzes").select("finished_at").eq("id", first.value.id).single();
    expect(new Date(completed.value[0].completedAt).getTime()).toBe(new Date(quizRow.data!.finished_at).getTime());

    // Andre quiz med 10 av 10: ingen ny rad, og tidspunkt og quiz-ID er uendret.
    const second = await data.createQuiz({ subchapterId, questionIds });
    if (second.status !== "ok") throw new Error(`quizen ble ikke laget: ${second.status}`);
    expect(await data.saveQuizResult(second.value.id, { correctCount: 10, carryThemeId: null, completes: true })).toEqual({
      status: "ok",
      value: true,
    });
    expect(await data.listCompletions([subchapterId])).toEqual(completed);

    // Avkrysningen kan verken endres eller slettes av den innloggede.
    const id = completed.value[0];
    const updated = await testUser
      .from("subchapter_completions")
      .update({ quiz_id: second.value.id })
      .eq("subchapter_id", subchapterId)
      .select("id");
    expect(updated.error?.code).toBe("42501");
    const deleted = await testUser.from("subchapter_completions").delete().eq("subchapter_id", subchapterId).select("id");
    expect(deleted.error?.code).toBe("42501");
    expect(await data.listCompletions([subchapterId])).toEqual({ status: "ok", value: [id] });

    // Uinnloggede kan ikke kalle funksjonen.
    const anonCall = await newClient().rpc("finish_quiz", {
      p_quiz_id: first.value.id,
      p_correct_count: 10,
      p_carry_theme_id: null,
      p_completes: true,
    });
    expect(anonCall.error?.code).toBe("42501");

    // Raden forsvinner med emnet (cascade via delkapittelet).
    const removed = await testUser.from("courses").delete().eq("id", courseId);
    expect(removed.error).toBeNull();
    const after = await testUser.from("subchapter_completions").select("id").eq("subchapter_id", subchapterId);
    expect(after.error).toBeNull();
    expect(after.data).toEqual([]);
  });

  it("gir testkontoen ingen av eierens feilrapporter, og stopper en med en annen eier", async () => {
    const { data, error } = await testUser.from("question_reports").select("id, owner_id");
    expect(error).toBeNull();
    expect(data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
    const other = "00000000-0000-0000-0000-000000000000";
    const insert = await testUser.from("question_reports").insert({ owner_id: other, question_id: other });
    expect(insert.error?.code).toBe("42501");
  });

  it("melder feil med report_quiz_question i en quiz som pågår og i en ferdig quiz", async () => {
    const code = `RQ${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Feilrapport" }).select("id").single();
    expect(course.error).toBeNull();
    createdIds.push(course.data!.id);
    const chapter = await testUser
      .from("chapters")
      .insert({ course_id: course.data!.id, number: 1, title: "Kapittel" })
      .select("id")
      .single();
    expect(chapter.error).toBeNull();
    const sub = await testUser
      .from("subchapters")
      .insert({ chapter_id: chapter.data!.id, number: "1.1", position: 1, title: "Del", note_text: "Notat" })
      .select("id")
      .single();
    expect(sub.error).toBeNull();
    const subchapterId = sub.data!.id;

    const data = new SupabaseDataSource(testUser, testUserId);
    const bank = await data.addQuestionBank({
      subchapterId,
      modelId: "claude-code/test",
      promptVersion: "innhold.v2",
      inputHash: "h",
      contentHash: "c",
      themes: ["Alfa"],
      questions: Array.from({ length: 12 }, (_, i) => ({
        question: `Spørsmål ${i + 1}?`,
        options: ["A", "B", "C", "D"],
        correctIndex: 0,
        explanation: "Fordi.",
        theme: "Alfa",
        sourceNumber: null,
        originalText: null,
      })),
    });
    expect(bank.status).toBe("ok");
    const questions = await data.listQuizBank(subchapterId);
    if (questions.status !== "ok") throw new Error("banken kunne ikke leses");
    const created = await data.createQuiz({ subchapterId, questionIds: questions.value.slice(0, 10).map((q) => q.id) });
    if (created.status !== "ok") throw new Error(`quizen ble ikke laget: ${created.status}`);
    const quiz = created.value;
    const [first, second, third] = quiz.items;

    // Uinnloggede kan ikke kalle funksjonen.
    const anonCall = await newClient().rpc("report_quiz_question", { p_item_id: first.id, p_comment: null });
    expect(anonCall.error?.code).toBe("42501");

    // Et besvart element i en quiz som pågår: ut av quizen og banken.
    expect(await data.answerQuizItem(first.id, 1, false)).toEqual({ status: "ok", value: true });
    expect(await data.reportQuizItem(first.id, "Fasit er feil")).toEqual({ status: "ok", value: true });
    // Å melde på nytt endrer ingenting.
    expect(await data.reportQuizItem(first.id, "Andre gang")).toEqual({ status: "ok", value: true });
    const reports = await testUser.from("question_reports").select("question_id, quiz_item_id, comment").eq("question_id", first.question.id);
    expect(reports.data).toEqual([{ question_id: first.question.id, quiz_item_id: first.id, comment: "Fasit er feil" }]);
    const retired = await testUser.from("quiz_questions").select("status, retired_at").eq("id", first.question.id).single();
    expect(retired.data).toMatchObject({ status: "trukket", retired_at: expect.any(String) });
    expect(await data.reportQuizItem("00000000-0000-0000-0000-000000000000", null)).toEqual({ status: "ok", value: false });

    // Et besvart element kan bare gå fra aktiv til trukket, med svaret uendret.
    expect(await data.answerQuizItem(second.id, 0, true)).toEqual({ status: "ok", value: true });
    const toReplaced = await testUser.from("quiz_items").update({ status: "erstattet" }).eq("id", second.id);
    expect(toReplaced.error?.code).toBe("23514");
    const withAnswer = await testUser.from("quiz_items").update({ status: "trukket", correct: false }).eq("id", second.id);
    expect(withAnswer.error?.code).toBe("23514");
    const back = await testUser.from("quiz_items").update({ status: "aktiv" }).eq("id", first.id);
    expect(back.error?.code).toBe("23514");

    const listed = await data.listQuizzes(subchapterId);
    if (listed.status !== "ok") throw new Error("quizene kunne ikke leses");
    expect(listed.value[0].items.find((i) => i.id === first.id)).toMatchObject({
      status: "trukket",
      questionRetired: true,
      chosenIndex: 1,
      correct: false,
    });

    // finish_quiz teller bare de aktive: 9.
    expect(await data.saveQuizResult(quiz.id, { correctCount: 9, carryThemeId: null, completes: true })).toEqual({
      status: "ok",
      value: true,
    });
    const finished = await data.listQuizzes(subchapterId);
    if (finished.status !== "ok") throw new Error("quizene kunne ikke leses");
    expect(finished.value[0]).toMatchObject({ status: "ferdig", correctCount: 9, total: 9 });

    // I en ferdig quiz trekkes spørsmålet tilbake, men quizen endres ikke.
    expect(await data.reportQuizItem(third.id, null)).toEqual({ status: "ok", value: true });
    const after = await data.listQuizzes(subchapterId);
    if (after.status !== "ok") throw new Error("quizene kunne ikke leses");
    expect(after.value[0]).toMatchObject({ correctCount: 9, total: 9 });
    expect(after.value[0].items.find((i) => i.id === third.id)).toMatchObject({ status: "aktiv", questionRetired: true });

    // De meldte spørsmålene er ikke i banken, og listes med tema og kommentar.
    const remaining = await data.listQuizBank(subchapterId);
    if (remaining.status !== "ok") throw new Error("banken kunne ikke leses");
    expect(remaining.value.map((q) => q.id)).not.toContain(first.question.id);
    expect(remaining.value.map((q) => q.id)).not.toContain(third.question.id);
    expect(remaining.value).toHaveLength(10);
    expect(await data.listQuestionReports([subchapterId])).toEqual({
      status: "ok",
      value: [
        { subchapterId, question: first.question.question, theme: "Alfa", comment: "Fasit er feil", reportedAt: expect.any(String) },
        { subchapterId, question: third.question.question, theme: "Alfa", comment: null, reportedAt: expect.any(String) },
      ],
    });

    // Rapporten kan verken endres eller slettes av den innloggede.
    const updated = await testUser.from("question_reports").update({ comment: "x" }).eq("question_id", first.question.id).select("id");
    expect(updated.error?.code).toBe("42501");
    const deleted = await testUser.from("question_reports").delete().eq("question_id", first.question.id).select("id");
    expect(deleted.error?.code).toBe("42501");
    // For lang kommentar stoppes av databasen også.
    const fourth = quiz.items[3];
    const tooLong = await testUser.rpc("report_quiz_question", { p_item_id: fourth.id, p_comment: "x".repeat(501) });
    expect(tooLong.error?.code).toBe("23514");
  });

  it("gir testkontoen ingen av eierens rapporter på sammendrag, og stopper en med en annen eier", async () => {
    const { data, error } = await testUser.from("summary_reports").select("id, owner_id");
    expect(error).toBeNull();
    expect(data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
    const other = "00000000-0000-0000-0000-000000000000";
    const insert = await testUser.from("summary_reports").insert({ owner_id: other, summary_version_id: other });
    expect(insert.error?.code).toBe("42501");
  });

  it("melder et sammendrag én gang per versjon, og en ny versjon er ikke meldt", async () => {
    const code = `RS${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Sammendragsrapport" }).select("id").single();
    expect(course.error).toBeNull();
    createdIds.push(course.data!.id);
    const chapter = await testUser
      .from("chapters")
      .insert({ course_id: course.data!.id, number: 1, title: "Kapittel" })
      .select("id")
      .single();
    expect(chapter.error).toBeNull();
    const sub = await testUser
      .from("subchapters")
      .insert({ chapter_id: chapter.data!.id, number: "1.1", position: 1, title: "Del", note_text: "Notat" })
      .select("id")
      .single();
    expect(sub.error).toBeNull();
    const subchapterId = sub.data!.id;

    const data = new SupabaseDataSource(testUser, testUserId);
    const version = { subchapterId, status: "klart" as const, modelId: "claude-code/test", promptVersion: "innhold.v2", inputHash: "h" };
    const first = await data.addSummaryVersion({ ...version, text: "Første tekst." });
    if (first.status !== "ok") throw new Error("versjonen ble ikke lagret");

    expect(await data.reportSummaryVersion(first.value.id, "Feil definisjon")).toEqual({ status: "ok", value: true });
    // Å melde på nytt gir ingen ny rad og endrer ikke kommentaren.
    expect(await data.reportSummaryVersion(first.value.id, "Andre gang")).toEqual({ status: "ok", value: true });
    const rows = await testUser.from("summary_reports").select("summary_version_id, comment").eq("summary_version_id", first.value.id);
    expect(rows.error).toBeNull();
    expect(rows.data).toEqual([{ summary_version_id: first.value.id, comment: "Feil definisjon" }]);
    // En versjon som ikke finnes, gir false og ingen rad.
    expect(await data.reportSummaryVersion("00000000-0000-0000-0000-000000000000", null)).toEqual({ status: "ok", value: false });
    expect(await data.reportSummaryVersion("abc", null)).toEqual({ status: "ok", value: false });

    // En ny klar versjon har ingen rapport. Den gamle står igjen.
    const second = await data.addSummaryVersion({ ...version, text: "Rettet tekst." });
    if (second.status !== "ok") throw new Error("versjonen ble ikke lagret");
    const listed = await data.listSummaryReports([subchapterId]);
    expect(listed).toEqual({
      status: "ok",
      value: [{ subchapterId, summaryVersionId: first.value.id, comment: "Feil definisjon", reportedAt: expect.any(String) }],
    });
    if (listed.status === "ok") expect(listed.value.map((r) => r.summaryVersionId)).not.toContain(second.value.id);

    // Uinnloggede kan ikke melde.
    const anonInsert = await newClient().from("summary_reports").insert({ summary_version_id: second.value.id });
    expect(anonInsert.error?.code).toBe("42501");

    // Rapporten kan verken endres eller slettes av den innloggede.
    const updated = await testUser.from("summary_reports").update({ comment: "x" }).eq("summary_version_id", first.value.id).select("id");
    expect(updated.error?.code).toBe("42501");
    const deleted = await testUser.from("summary_reports").delete().eq("summary_version_id", first.value.id).select("id");
    expect(deleted.error?.code).toBe("42501");
    // For lang kommentar stoppes av databasen også.
    const tooLong = await testUser.from("summary_reports").insert({ summary_version_id: second.value.id, comment: "x".repeat(501) });
    expect(tooLong.error?.code).toBe("23514");

    // Rapporten forsvinner med emnet (cascade via versjonen).
    const removed = await testUser.from("courses").delete().eq("id", course.data!.id);
    expect(removed.error).toBeNull();
    const after = await testUser.from("summary_reports").select("id").eq("summary_version_id", first.value.id);
    expect(after.error).toBeNull();
    expect(after.data).toEqual([]);
  });

  it("lar importen skrive og lese med service role, også rapportene eieren har sendt", async () => {
    // Samme vei som importen (src/composition/script.ts): service role-klienten, eieren satt i adapteren.
    const service = new SupabaseDataSource(serviceClient(), testUserId);
    const code = `SR${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Service role" }).select("id").single();
    expect(course.error).toBeNull();
    const courseId = course.data!.id;
    createdIds.push(courseId);

    const courses = await service.listCourses();
    if (courses.status !== "ok") throw new Error("emnene kunne ikke leses med service role");
    expect(courses.value.map((c) => c.id)).toContain(courseId);
    const saved = await service.saveChapter(courseId, {
      number: 1,
      title: "Kapittel",
      learningGoals: "",
      keyConcepts: "",
      subchapters: [{ number: "1.1", title: "Del", noteText: "Notat" }],
    });
    expect(saved.status).toBe("ok");
    const chapters = await service.listChapters(courseId);
    if (chapters.status !== "ok") throw new Error("kapitlene kunne ikke leses med service role");
    const subchapterId = chapters.value[0].subchapters[0].id;

    const meta = { subchapterId, modelId: "claude-code/test", promptVersion: "innhold.v2", inputHash: "h" };
    const summary = await service.addSummaryVersion({ ...meta, status: "klart", text: "Sammendrag." });
    if (summary.status !== "ok") throw new Error("sammendraget ble ikke lagret med service role");
    const bank = await service.addQuestionBank({
      ...meta,
      contentHash: "c",
      themes: ["Alfa"],
      questions: Array.from({ length: 10 }, (_, i) => ({
        question: `Spørsmål ${i + 1}?`,
        options: ["A", "B", "C", "D"],
        correctIndex: 0,
        explanation: "Fordi.",
        theme: "Alfa",
        sourceNumber: null,
        originalText: null,
      })),
    });
    expect(bank.status).toBe("ok");
    const summaries = await service.listSummaryVersions([subchapterId]);
    expect(summaries).toMatchObject({ status: "ok", value: [{ latestReady: { id: summary.value.id } }] });
    const banks = await service.listQuestionBanks([subchapterId]);
    expect(banks).toMatchObject({ status: "ok", value: [{ latestReady: { id: bank.status === "ok" ? bank.value.id : "" } }] });

    // Eieren melder et spørsmål og sammendraget i appen.
    const owner = new SupabaseDataSource(testUser, testUserId);
    const questions = await owner.listQuizBank(subchapterId);
    if (questions.status !== "ok") throw new Error("banken kunne ikke leses");
    const quiz = await owner.createQuiz({ subchapterId, questionIds: questions.value.map((q) => q.id) });
    if (quiz.status !== "ok") throw new Error(`quizen ble ikke laget: ${quiz.status}`);
    expect(await owner.reportQuizItem(quiz.value.items[0].id, "Feil svar")).toEqual({ status: "ok", value: true });
    expect(await owner.reportSummaryVersion(summary.value.id, "Feil definisjon")).toEqual({ status: "ok", value: true });

    // Importen ser begge rapportene.
    expect(await service.listSummaryReports([subchapterId])).toEqual({
      status: "ok",
      value: [{ subchapterId, summaryVersionId: summary.value.id, comment: "Feil definisjon", reportedAt: expect.any(String) }],
    });
    expect(await service.listQuestionReports([subchapterId])).toEqual({
      status: "ok",
      value: [{ subchapterId, question: quiz.value.items[0].question.question, theme: "Alfa", comment: "Feil svar", reportedAt: expect.any(String) }],
    });
  });

  it("gir testkontoen ingen av eierens studieplaner", async () => {
    const { data, error } = await testUser.from("study_plans").select("id, owner_id");
    expect(error).toBeNull();
    expect(data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
  });

  it("stopper en studieplan med en annen eier eller for et emne som ikke er testkontoens", async () => {
    const other = "00000000-0000-0000-0000-000000000000";
    const plan = { course_id: other, exam_date: "2026-12-10", plan_start: "2026-11-26", g0: 0, r0: 1, d: 10 };
    const foreignOwner = await testUser.from("study_plans").insert({ owner_id: other, ...plan });
    expect(foreignOwner.error?.code).toBe("42501");
    const foreignCourse = await testUser.from("study_plans").insert(plan);
    expect(foreignCourse.error?.code).toBe("23503");
  });

  it("endrer ingen av eierens studieplaner", async () => {
    // RLS skjuler radene som ikke er testkontoens, så oppdateringen treffer ingen av dem.
    const updated = await testUser
      .from("study_plans")
      .update({ exam_date: "2030-01-01" })
      .neq("owner_id", testUserId)
      .select("id");
    expect(updated.error).toBeNull();
    expect(updated.data).toEqual([]);
  });

  it("lagrer, erstatter og leser planen gjennom adapteren, og sletter den bare med emnet", async () => {
    const code = `SP${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Studieplan" }).select("id").single();
    expect(course.error).toBeNull();
    const courseId = course.data!.id;
    createdIds.push(courseId);
    const data = new SupabaseDataSource(testUser, testUserId);

    expect(await data.getStudyPlan(courseId)).toEqual({ status: "ok", value: null });
    const first = { courseId, examDate: "2026-12-10", planStart: "2026-11-26", g0: 7, r0: 2, d: 10 };
    expect(await data.saveStudyPlan(first)).toEqual({ status: "ok", value: first });
    const second = { ...first, examDate: "2026-12-11", d: 11 };
    expect(await data.saveStudyPlan(second)).toEqual({ status: "ok", value: second });
    expect(await data.getStudyPlan(courseId)).toEqual({ status: "ok", value: second });

    const rows = await testUser.from("study_plans").select("id, owner_id").eq("course_id", courseId);
    expect(rows.error).toBeNull();
    expect(rows.data).toEqual([{ id: expect.any(String), owner_id: testUserId }]);

    // Databasen stopper en eksamensdato som ikke er etter planstart.
    expect(await data.saveStudyPlan({ ...first, examDate: "2026-11-26" })).toEqual({ status: "unavailable" });

    // Planen kan ikke slettes direkte, bare med emnet.
    const deleted = await testUser.from("study_plans").delete().eq("course_id", courseId).select("id");
    expect(deleted.error?.code).toBe("42501");
    const removed = await testUser.from("courses").delete().eq("id", courseId);
    expect(removed.error).toBeNull();
    const after = await testUser.from("study_plans").select("id").eq("course_id", courseId);
    expect(after.error).toBeNull();
    expect(after.data).toEqual([]);
  });

  it("gir testkontoen ingen av eierens gjennomgangsspørsmål", async () => {
    const { data, error } = await testUser.from("review_questions").select("id, owner_id");
    expect(error).toBeNull();
    expect(data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
  });

  it("stopper et gjennomgangsspørsmål med en annen eier", async () => {
    const other = "00000000-0000-0000-0000-000000000000";
    const { error } = await testUser.from("review_questions").insert({
      owner_id: other,
      chapter_id: other,
      position: 1,
      text: "Hva?",
      normalized_text: "hva?",
    });
    expect(error?.code).toBe("42501");
  });

  it("lar ikke den innloggede skrive gjennomgangsspørsmål, heller ikke egne eller med sync_review_questions", async () => {
    const code = `GS${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Gjennomgang" }).select("id").single();
    expect(course.error).toBeNull();
    createdIds.push(course.data!.id);
    const chapter = await testUser
      .from("chapters")
      .insert({ course_id: course.data!.id, number: 1, title: "Kapittel" })
      .select("id")
      .single();
    expect(chapter.error).toBeNull();
    const chapterId = chapter.data!.id;

    const inserted = await testUser
      .from("review_questions")
      .insert({ owner_id: testUserId, chapter_id: chapterId, position: 1, text: "Hva?", normalized_text: "hva?" });
    expect(inserted.error?.code).toBe("42501");
    const updated = await testUser.from("review_questions").update({ text: "x" }).eq("chapter_id", chapterId).select("id");
    expect(updated.error?.code).toBe("42501");
    const deleted = await testUser.from("review_questions").delete().eq("chapter_id", chapterId).select("id");
    expect(deleted.error?.code).toBe("42501");
    const synced = await testUser.rpc("sync_review_questions", {
      p_owner_id: testUserId,
      p_chapter_id: chapterId,
      p_questions: [{ text: "Hva?", normalized_text: "hva?" }],
      p_source: "notatfil",
    });
    expect(synced.error?.code).toBe("42501");
    const data = new SupabaseDataSource(testUser, testUserId);
    expect(await data.syncReviewQuestions(chapterId, ["Hva?"], "notatfil")).toEqual({ status: "unavailable" });
    expect(await data.listReviewQuestions(chapterId)).toEqual({ status: "ok", value: [] });
  });

  it("gir testkontoen ingen av eierens forklaringsspørsmål", async () => {
    const { data, error } = await testUser.from("explanation_questions").select("id, owner_id");
    expect(error).toBeNull();
    expect(data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
  });

  it("lar ikke den innloggede skrive forklaringsspørsmål, heller ikke egne eller med replace_explanation_questions", async () => {
    const code = `FQ${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Forklaring" }).select("id").single();
    expect(course.error).toBeNull();
    createdIds.push(course.data!.id);
    const chapter = await testUser
      .from("chapters")
      .insert({ course_id: course.data!.id, number: 1, title: "Kapittel" })
      .select("id")
      .single();
    expect(chapter.error).toBeNull();
    const sub = await testUser
      .from("subchapters")
      .insert({ chapter_id: chapter.data!.id, number: "1.1", position: 1, title: "Del", note_text: "Notat" })
      .select("id")
      .single();
    expect(sub.error).toBeNull();
    const subchapterId = sub.data!.id;

    const hash = "a".repeat(64);
    const row = {
      owner_id: testUserId,
      subchapter_id: subchapterId,
      position: 1,
      text: "Forklar?",
      normalized_text: "forklar?",
      learning_outcomes: ["x"],
      points: ["p"],
      input_hash: hash,
      model_id: "m",
      prompt_version: "forklaring.v1",
    };
    const inserted = await testUser.from("explanation_questions").insert(row);
    expect(inserted.error?.code).toBe("42501");
    const other = await testUser
      .from("explanation_questions")
      .insert({ ...row, owner_id: "00000000-0000-0000-0000-000000000000" });
    expect(other.error?.code).toBe("42501");
    const updated = await testUser
      .from("explanation_questions")
      .update({ text: "x" })
      .eq("subchapter_id", subchapterId)
      .select("id");
    expect(updated.error?.code).toBe("42501");
    const deleted = await testUser.from("explanation_questions").delete().eq("subchapter_id", subchapterId).select("id");
    expect(deleted.error?.code).toBe("42501");
    const replaced = await testUser.rpc("replace_explanation_questions", {
      p_owner_id: testUserId,
      p_subchapter_id: subchapterId,
      p_questions: [{ text: "Forklar?", normalized_text: "forklar?", learning_outcomes: ["x"], points: ["p"], input_hash: hash, model_id: "m", prompt_version: "v" }],
    });
    expect(replaced.error?.code).toBe("42501");
    const data = new SupabaseDataSource(testUser, testUserId);
    const question = { text: "Forklar?", learningOutcomes: ["x"], points: ["p"], inputHash: hash, modelId: "m", promptVersion: "v" };
    expect(await data.replaceExplanationQuestions(subchapterId, [question])).toEqual({ status: "unavailable" });
    expect(await data.listExplanationQuestions(subchapterId)).toEqual({ status: "ok", value: [] });
  });

  it("gir uinnloggede ingen tilgang til tabellene", async () => {
    const anon = newClient();
    const courses = await anon.from("courses").select("id");
    const settings = await anon.from("user_settings").select("owner_id");
    expect(courses.error?.code).toBe("42501");
    expect(settings.error?.code).toBe("42501");
    for (const table of [
      "chapters",
      "subchapters",
      "summary_versions",
      "question_bank_versions",
      "themes",
      "quiz_questions",
      "sessions",
      "quizzes",
      "quiz_items",
      "subchapter_completions",
      "question_reports",
      "summary_reports",
      "study_plans",
      "review_questions",
      "chapter_reviews",
      "written_answers",
      "review_model_answers",
      "explanation_questions",
      "explanation_practices",
      "explanation_answers",
    ]) {
      const { error } = await anon.from(table).select("id");
      expect(error?.code).toBe("42501");
    }
    const skips = await anon.from("chapter_review_skips").select("review_id");
    expect(skips.error?.code).toBe("42501");
    const created = await anon.rpc("create_chapter_review", { p_chapter_id: "00000000-0000-0000-0000-000000000000" });
    expect(created.error?.code).toBe("42501");
    const practice = await anon.rpc("create_explanation_practice", {
      p_course_id: "00000000-0000-0000-0000-000000000000",
      p_subchapter_id: null,
      p_question_ids: ["00000000-0000-0000-0000-000000000000"],
    });
    expect(practice.error?.code).toBe("42501");
  });

  it("gir testkontoen ingen av eierens kapittelgjennomganger, overhopp eller skrevne svar", async () => {
    const reviews = await testUser.from("chapter_reviews").select("id, owner_id");
    const skips = await testUser.from("chapter_review_skips").select("review_id, owner_id");
    const answers = await testUser.from("written_answers").select("id, owner_id");
    for (const result of [reviews, skips, answers]) {
      expect(result.error).toBeNull();
      expect(result.data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
    }
  });

  it("stopper en kapittelgjennomgang, et overhopp og et skrevet svar med en annen eier", async () => {
    const other = "00000000-0000-0000-0000-000000000000";
    const review = await testUser.from("chapter_reviews").insert({ owner_id: other, session_id: other, chapter_id: other });
    expect(review.error?.code).toBe("42501");
    // Triggeren `chapter_review_rows_check` kjører før RLS og finner ikke gjennomgangen, så den
    // stopper raden først (55000). Uansett lagres ingenting.
    const skip = await testUser.from("chapter_review_skips").insert({ owner_id: other, review_id: other, question_id: other });
    expect(["42501", "55000"]).toContain(skip.error?.code);
    const answer = await testUser
      .from("written_answers")
      .insert({ owner_id: other, session_id: other, review_id: other, question_id: other, text: "Svar." });
    expect(["42501", "55000"]).toContain(answer.error?.code);
  });

  it("starter, svarer, hopper over og avslutter en kapittelgjennomgang gjennom adapteren", async () => {
    const service = createClient(url, required("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const code = `KG${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Kapittelgjennomgang" }).select("id").single();
    expect(course.error).toBeNull();
    createdIds.push(course.data!.id);
    const chapters = await testUser
      .from("chapters")
      .insert([
        { course_id: course.data!.id, number: 1, title: "En" },
        { course_id: course.data!.id, number: 2, title: "To" },
      ])
      .select("id, number");
    expect(chapters.error).toBeNull();
    const chapterId = chapters.data!.find((c) => c.number === 1)!.id;
    const otherChapterId = chapters.data!.find((c) => c.number === 2)!.id;

    // Spørsmålene lages med service role, som importen.
    const importer = new SupabaseDataSource(service, testUserId);
    expect(await importer.syncReviewQuestions(chapterId, ["En?", "To?"], "notatfil")).toMatchObject({ status: "ok" });
    expect(await importer.syncReviewQuestions(otherChapterId, ["Annet?"], "notatfil")).toMatchObject({ status: "ok" });
    const data = new SupabaseDataSource(testUser, testUserId);
    const listed = await data.listReviewQuestions(chapterId);
    const other = await data.listReviewQuestions(otherChapterId);
    if (listed.status !== "ok" || other.status !== "ok") throw new Error("spørsmålene kunne ikke leses");
    const [q1, q2] = listed.value;
    const foreign = other.value[0];

    // Økt og gjennomgang lages sammen, og bare én kan være i gang.
    const created = await data.createChapterReview(chapterId);
    if (created.status !== "ok") throw new Error(`gjennomgangen ble ikke laget: ${created.status}`);
    const review = created.value;
    expect(review).toMatchObject({ chapterId, status: "pågår", finishedAt: null, answers: [], skips: [] });
    const sessions = await testUser.from("sessions").select("id").eq("id", review.sessionId);
    expect(sessions.data).toHaveLength(1);
    expect(await data.createChapterReview(chapterId)).toEqual({ status: "duplicate" });
    expect(await data.createChapterReview("abc")).toEqual({ status: "unavailable" });

    // Overhopp: et nytt overhopp flytter tidspunktet.
    expect(await data.skipReviewQuestion(review.id, q1.id)).toEqual({ status: "ok", value: true });
    const firstSkip = await data.listChapterReviews(chapterId);
    expect(await data.skipReviewQuestion(review.id, q1.id)).toEqual({ status: "ok", value: true });
    const secondSkip = await data.listChapterReviews(chapterId);
    if (firstSkip.status !== "ok" || secondSkip.status !== "ok") throw new Error("utilgjengelig");
    expect(secondSkip.value[0].skips).toHaveLength(1);
    expect(Date.parse(secondSkip.value[0].skips[0].skippedAt)).toBeGreaterThanOrEqual(Date.parse(firstSkip.value[0].skips[0].skippedAt));
    // Et spørsmål fra et annet kapittel kan verken hoppes over eller besvares.
    expect(await data.skipReviewQuestion(review.id, foreign.id)).toEqual({ status: "ok", value: false });
    const answer = { reviewId: review.id, sessionId: review.sessionId };
    expect(await data.saveWrittenAnswer({ ...answer, questionId: foreign.id, text: "Feil kapittel." })).toEqual({
      status: "ok",
      value: false,
    });

    // Første svar gjelder, og svaret kan verken endres eller slettes.
    expect(await data.saveWrittenAnswer({ ...answer, questionId: q2.id, text: "Første." })).toEqual({ status: "ok", value: true });
    expect(await data.saveWrittenAnswer({ ...answer, questionId: q2.id, text: "Andre." })).toEqual({ status: "ok", value: false });
    const rows = await testUser.from("written_answers").select("text, session_id").eq("review_id", review.id);
    expect(rows.data).toEqual([{ text: "Første.", session_id: review.sessionId }]);
    const updated = await testUser.from("written_answers").update({ text: "x" }).eq("review_id", review.id).select("id");
    expect(updated.error?.code).toBe("42501");
    const deleted = await testUser.from("written_answers").delete().eq("review_id", review.id).select("id");
    expect(deleted.error?.code).toBe("42501");
    // Databasen stopper tomme, utrimmede og for lange svar, og et svar i en annen økt.
    for (const text of ["", " Svar.", "x".repeat(5001)]) {
      const bad = await testUser
        .from("written_answers")
        .insert({ session_id: review.sessionId, review_id: review.id, question_id: q1.id, text });
      expect(bad.error?.code).toBe("23514");
    }
    const otherSession = await testUser.from("sessions").insert({}).select("id").single();
    expect(otherSession.error).toBeNull();
    const wrongSession = await testUser
      .from("written_answers")
      .insert({ session_id: otherSession.data!.id, review_id: review.id, question_id: q1.id, text: "Svar." });
    expect(wrongSession.error?.code).toBe("23503");
    await testUser.from("sessions").delete().eq("id", otherSession.data!.id);

    // Gjennomgangen slettes ikke av den innloggede, og avsluttes bare én gang.
    const removedReview = await testUser.from("chapter_reviews").delete().eq("id", review.id).select("id");
    expect(removedReview.error?.code).toBe("42501");
    expect(await data.finishChapterReview(review.id)).toEqual({ status: "ok", value: true });
    expect(await data.finishChapterReview(review.id)).toEqual({ status: "ok", value: false });
    const frozen = await testUser.from("chapter_reviews").update({ status: "pågår", finished_at: null }).eq("id", review.id);
    expect(frozen.error?.code).toBe("23514");
    // Ingenting lagres i en ferdig gjennomgang.
    expect(await data.saveWrittenAnswer({ ...answer, questionId: q1.id, text: "Etterpå." })).toEqual({ status: "ok", value: false });
    expect(await data.skipReviewQuestion(review.id, q1.id)).toEqual({ status: "ok", value: false });

    const finished = await data.listChapterReviews(chapterId);
    expect(finished).toEqual({
      status: "ok",
      value: [
        expect.objectContaining({
          id: review.id,
          status: "ferdig",
          finishedAt: expect.any(String),
          answers: [expect.objectContaining({ questionId: q2.id, text: "Første.", sessionId: review.sessionId })],
          skips: [expect.objectContaining({ questionId: q1.id })],
        }),
      ],
    });

    // En ny runde kan startes, og den forrige står.
    const again = await data.createChapterReview(chapterId);
    expect(again).toMatchObject({ status: "ok", value: { status: "pågår", answers: [] } });
    const both = await data.listChapterReviews(chapterId);
    expect(both.status === "ok" && both.value.map((r) => r.status)).toEqual(["pågår", "ferdig"]);

    // Alt forsvinner med emnet (cascade via kapittelet).
    const removed = await testUser.from("courses").delete().eq("id", course.data!.id);
    expect(removed.error).toBeNull();
    const after = await testUser.from("chapter_reviews").select("id").eq("chapter_id", chapterId);
    expect(after.data).toEqual([]);
    const answersAfter = await testUser.from("written_answers").select("id").eq("review_id", review.id);
    expect(answersAfter.data).toEqual([]);
  });

  it("gir testkontoen ingen av eierens modellsvar, og stopper et modellsvar med en annen eier", async () => {
    const { data, error } = await testUser.from("review_model_answers").select("id, owner_id");
    expect(error).toBeNull();
    expect(data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
    const other = "00000000-0000-0000-0000-000000000000";
    const inserted = await testUser.from("review_model_answers").insert({
      owner_id: other,
      question_id: other,
      learning_outcomes: ["x"],
      points: ["y"],
      input_hash: "a".repeat(64),
      model_id: "m",
      prompt_version: "modellsvar.v1",
    });
    expect(inserted.error?.code).toBe("42501");
    // Selvvurderingen kan bare settes på egne svar: RLS gir ingen rader å oppdatere.
    const foreign = await testUser
      .from("written_answers")
      .update({ self_assessment: "noe", model_answer_id: other })
      .neq("owner_id", testUserId)
      .select("id");
    expect(foreign.data ?? []).toEqual([]);
  });

  it("viser modellsvaret fra importen og lagrer selvvurderingen én gang, også i en ferdig gjennomgang", async () => {
    const service = createClient(url, required("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const code = `MS${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Modellsvar" }).select("id").single();
    expect(course.error).toBeNull();
    createdIds.push(course.data!.id);
    const chapter = await testUser
      .from("chapters")
      .insert({ course_id: course.data!.id, number: 1, title: "En" })
      .select("id")
      .single();
    expect(chapter.error).toBeNull();
    const chapterId = chapter.data!.id;

    // Spørsmålene og modellsvarene lages med service role, som importen.
    const importer = new SupabaseDataSource(service, testUserId);
    expect(await importer.syncReviewQuestions(chapterId, ["En?", "To?"], "notatfil")).toMatchObject({ status: "ok" });
    const data = new SupabaseDataSource(testUser, testUserId);
    const listed = await data.listReviewQuestions(chapterId);
    if (listed.status !== "ok") throw new Error("spørsmålene kunne ikke leses");
    const [q1, q2] = listed.value;
    const model = (questionId: string, points: string[]) => ({
      questionId,
      learningOutcomes: ["kunne beskrive dataflyt"],
      points,
      inputHash: "a".repeat(64),
      modelId: "claude-code/test",
      promptVersion: "modellsvar.v1",
    });
    const old = await importer.addModelAnswer(model(q1.id, ["Gammelt."]));
    const m1 = await importer.addModelAnswer(model(q1.id, ["Nytt."]));
    const m2 = await importer.addModelAnswer(model(q2.id, ["To."]));
    if (old.status !== "ok" || m1.status !== "ok" || m2.status !== "ok") throw new Error("modellsvarene ble ikke lagret");

    // Den innloggede leser siste versjon, men kan ikke skrive modellsvar.
    const latest = await data.listModelAnswers([q1.id, q2.id]);
    expect(latest.status === "ok" && latest.value.map((a) => [a.questionId, a.points])).toEqual([
      [q1.id, ["Nytt."]],
      [q2.id, ["To."]],
    ]);
    expect(await data.addModelAnswer(model(q1.id, ["Eget."]))).toEqual({ status: "unavailable" });
    const changed = await testUser.from("review_model_answers").update({ points: ["x"] }).eq("id", m1.value.id).select("id");
    expect(changed.error?.code).toBe("42501");
    const removedModel = await testUser.from("review_model_answers").delete().eq("id", m1.value.id).select("id");
    expect(removedModel.error?.code).toBe("42501");

    const created = await data.createChapterReview(chapterId);
    if (created.status !== "ok") throw new Error(`gjennomgangen ble ikke laget: ${created.status}`);
    const review = created.value;
    const answer = { reviewId: review.id, sessionId: review.sessionId };
    expect(await data.saveWrittenAnswer({ ...answer, questionId: q1.id, text: "Svar en." })).toEqual({ status: "ok", value: true });
    const afterFirst = await data.listChapterReviews(chapterId);
    if (afterFirst.status !== "ok") throw new Error("utilgjengelig");
    const a1 = afterFirst.value[0].answers[0];
    expect(a1).toMatchObject({ selfAssessment: null, modelAnswerId: null });

    // Modellsvaret må høre til samme spørsmål, og verdien må være en av de tre.
    expect(await data.saveSelfAssessment(a1.id, "noe", m2.value.id)).toEqual({ status: "unavailable" });
    const badValue = await testUser
      .from("written_answers")
      .update({ self_assessment: "alt", model_answer_id: m1.value.id })
      .eq("id", a1.id);
    expect(badValue.error?.code).toBe("23514");
    const withoutModel = await testUser.from("written_answers").update({ self_assessment: "noe" }).eq("id", a1.id);
    expect(withoutModel.error?.code).toBe("23514");

    // Første vurdering gjelder, og svarteksten kan fortsatt ikke endres.
    expect(await data.saveSelfAssessment(a1.id, "noe", m1.value.id)).toEqual({ status: "ok", value: true });
    expect(await data.saveSelfAssessment(a1.id, "lite", m1.value.id)).toEqual({ status: "ok", value: false });
    const direct = await testUser
      .from("written_answers")
      .update({ self_assessment: "lite", model_answer_id: m1.value.id })
      .eq("id", a1.id);
    expect(direct.error?.code).toBe("55000");
    const text = await testUser.from("written_answers").update({ text: "x" }).eq("id", a1.id).select("id");
    expect(text.error?.code).toBe("42501");

    // Siste svar setter gjennomgangen ferdig, og vurderingen kan likevel lagres.
    expect(await data.saveWrittenAnswer({ ...answer, questionId: q2.id, text: "Svar to." })).toEqual({ status: "ok", value: true });
    expect(await data.finishChapterReview(review.id)).toEqual({ status: "ok", value: true });
    const finished = await data.listChapterReviews(chapterId);
    if (finished.status !== "ok") throw new Error("utilgjengelig");
    const a2 = finished.value[0].answers.find((a) => a.questionId === q2.id)!;
    expect(await data.saveSelfAssessment(a2.id, "det meste", m2.value.id)).toEqual({ status: "ok", value: true });
    const rows = await testUser
      .from("written_answers")
      .select("text, session_id, self_assessment, model_answer_id")
      .eq("review_id", review.id)
      .order("answered_at");
    expect(rows.data).toEqual([
      { text: "Svar en.", session_id: review.sessionId, self_assessment: "noe", model_answer_id: m1.value.id },
      { text: "Svar to.", session_id: review.sessionId, self_assessment: "det meste", model_answer_id: m2.value.id },
    ]);

    // Alt forsvinner med emnet (cascade via kapittelet og spørsmålene).
    const removed = await testUser.from("courses").delete().eq("id", course.data!.id);
    expect(removed.error).toBeNull();
    const modelsAfter = await service.from("review_model_answers").select("id").in("question_id", [q1.id, q2.id]);
    expect(modelsAfter.data).toEqual([]);
  });

  it("gir testkontoen ingen av eierens forklaringsøvinger eller -svar, og stopper rader med en annen eier", async () => {
    const practices = await testUser.from("explanation_practices").select("id, owner_id");
    const answers = await testUser.from("explanation_answers").select("id, owner_id");
    for (const result of [practices, answers]) {
      expect(result.error).toBeNull();
      expect(result.data?.filter((row) => row.owner_id !== testUserId)).toEqual([]);
    }
    const other = "00000000-0000-0000-0000-000000000000";
    // Triggerne kjører før RLS og finner ikke spørsmålene eller øvingen, så de kan stoppe raden først
    // (55000). Uansett lagres ingenting.
    const practice = await testUser
      .from("explanation_practices")
      .insert({ owner_id: other, session_id: other, course_id: other, question_ids: [other] });
    expect(["42501", "55000"]).toContain(practice.error?.code);
    const answer = await testUser
      .from("explanation_answers")
      .insert({ owner_id: other, session_id: other, practice_id: other, question_id: other, text: "Svar." });
    expect(["42501", "55000"]).toContain(answer.error?.code);
    const foreign = await testUser
      .from("explanation_answers")
      .update({ self_assessment: "noe" })
      .neq("owner_id", testUserId)
      .select("id");
    expect(foreign.data ?? []).toEqual([]);
  });

  it("starter en øving, lagrer svar og selvvurdering én gang gjennom adapteren, og beholder svaret når spørsmålet trekkes tilbake", async () => {
    const service = createClient(url, required("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const code = `FO${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Forklaringsøving" }).select("id").single();
    expect(course.error).toBeNull();
    const courseId = course.data!.id;
    createdIds.push(courseId);
    const otherCourse = await testUser
      .from("courses")
      .insert({ code: `${code.slice(0, 18)}X`, name: "Annet emne" })
      .select("id")
      .single();
    expect(otherCourse.error).toBeNull();
    createdIds.push(otherCourse.data!.id);
    const chapter = await testUser
      .from("chapters")
      .insert({ course_id: courseId, number: 1, title: "En" })
      .select("id")
      .single();
    expect(chapter.error).toBeNull();
    const subs = await testUser
      .from("subchapters")
      .insert([
        { chapter_id: chapter.data!.id, number: "1.1", position: 1, title: "Del en", note_text: "Notat" },
        { chapter_id: chapter.data!.id, number: "1.2", position: 2, title: "Del to", note_text: "Notat" },
      ])
      .select("id, number");
    expect(subs.error).toBeNull();
    const s1 = subs.data!.find((s) => s.number === "1.1")!.id;
    const s2 = subs.data!.find((s) => s.number === "1.2")!.id;

    // Spørsmålene lages med service role, som importen.
    const importer = new SupabaseDataSource(service, testUserId);
    const question = (text: string) => ({
      text,
      learningOutcomes: ["kunne forklare flyt"],
      points: ["Et punkt."],
      inputHash: "a".repeat(64),
      modelId: "claude-code/test",
      promptVersion: "forklaring.v1",
    });
    expect(await importer.replaceExplanationQuestions(s1, [question("En?"), question("To?")])).toMatchObject({ status: "ok" });
    expect(await importer.replaceExplanationQuestions(s2, [question("Tre?")])).toMatchObject({ status: "ok" });
    const data = new SupabaseDataSource(testUser, testUserId);
    const listed1 = await data.listExplanationQuestions(s1);
    const listed2 = await data.listExplanationQuestions(s2);
    if (listed1.status !== "ok" || listed2.status !== "ok") throw new Error("spørsmålene kunne ikke leses");
    const [q1, q2] = listed1.value;
    const [q3] = listed2.value;

    // Spørsmålene må høre til emnet og delkapittelet, uten doble.
    expect(await data.createExplanationPractice({ courseId, subchapterId: s1, questionIds: [q1.id, q3.id] })).toEqual({
      status: "unavailable",
    });
    expect(
      await data.createExplanationPractice({ courseId: otherCourse.data!.id, subchapterId: null, questionIds: [q1.id] }),
    ).toEqual({ status: "unavailable" });
    expect(await data.createExplanationPractice({ courseId, subchapterId: null, questionIds: [q1.id, q1.id] })).toEqual({
      status: "unavailable",
    });
    expect(await data.createExplanationPractice({ courseId, subchapterId: null, questionIds: [] })).toEqual({
      status: "unavailable",
    });

    // Økt og øving lages sammen, med rekkefølgen som ble gitt.
    const created = await data.createExplanationPractice({ courseId, subchapterId: s1, questionIds: [q2.id, q1.id] });
    if (created.status !== "ok") throw new Error(`øvingen ble ikke laget: ${created.status}`);
    const practice = created.value;
    expect(practice).toMatchObject({ courseId, subchapterId: s1, questionIds: [q2.id, q1.id], answers: [] });
    const sessions = await testUser.from("sessions").select("id").eq("id", practice.sessionId);
    expect(sessions.data).toHaveLength(1);
    const whole = await data.createExplanationPractice({ courseId, subchapterId: null, questionIds: [q3.id, q1.id] });
    expect(whole).toMatchObject({ status: "ok", value: { subchapterId: null } });

    // Første svar gjelder, og et spørsmål utenfor øvingen lagres ikke.
    const answer = { practiceId: practice.id, sessionId: practice.sessionId };
    expect(await data.saveExplanationAnswer({ ...answer, questionId: q3.id, text: "Feil." })).toEqual({ status: "ok", value: false });
    expect(await data.saveExplanationAnswer({ ...answer, questionId: q2.id, text: "Første." })).toEqual({ status: "ok", value: true });
    expect(await data.saveExplanationAnswer({ ...answer, questionId: q2.id, text: "Andre." })).toEqual({ status: "ok", value: false });
    // Databasen stopper tomme, utrimmede og for lange svar, og et svar i en annen økt.
    for (const text of ["", " Svar.", "x".repeat(5001)]) {
      const bad = await testUser
        .from("explanation_answers")
        .insert({ session_id: practice.sessionId, practice_id: practice.id, question_id: q1.id, text });
      expect(bad.error?.code).toBe("23514");
    }
    const otherSession = await testUser.from("sessions").insert({}).select("id").single();
    expect(otherSession.error).toBeNull();
    const wrongSession = await testUser
      .from("explanation_answers")
      .insert({ session_id: otherSession.data!.id, practice_id: practice.id, question_id: q1.id, text: "Svar." });
    expect(wrongSession.error?.code).toBe("23503");
    await testUser.from("sessions").delete().eq("id", otherSession.data!.id);

    // En ny import trekker spørsmålene tilbake mens q1 vises. Svaret lagres likevel.
    expect(await importer.replaceExplanationQuestions(s1, [question("Ny?")])).toMatchObject({ status: "ok" });
    expect(await data.saveExplanationAnswer({ ...answer, questionId: q1.id, text: "Etter importen." })).toEqual({
      status: "ok",
      value: true,
    });

    const listed = await data.listExplanationPractices(courseId);
    if (listed.status !== "ok") throw new Error("utilgjengelig");
    expect(listed.value.map((p) => p.id)).toEqual([whole.status === "ok" ? whole.value.id : "", practice.id]);
    const saved = listed.value[1].answers;
    expect(saved.map((a) => [a.questionId, a.text, a.selfAssessment, a.assessedAt])).toEqual([
      [q2.id, "Første.", null, null],
      [q1.id, "Etter importen.", null, null],
    ]);
    expect(await data.listExplanationPractices(otherCourse.data!.id)).toEqual({ status: "ok", value: [] });
    expect(await data.listExplanationPractices("abc")).toEqual({ status: "ok", value: [] });

    // Selvvurderingen settes én gang, med tidspunkt fra databasen, og svaret endres aldri.
    const badValue = await testUser.from("explanation_answers").update({ self_assessment: "alt" }).eq("id", saved[0].id);
    expect(badValue.error?.code).toBe("23514");
    expect(await data.saveExplanationAssessment(saved[0].id, "noe")).toEqual({ status: "ok", value: true });
    expect(await data.saveExplanationAssessment(saved[0].id, "lite")).toEqual({ status: "ok", value: false });
    const direct = await testUser.from("explanation_answers").update({ self_assessment: "lite" }).eq("id", saved[0].id);
    expect(direct.error?.code).toBe("55000");
    const text = await testUser.from("explanation_answers").update({ text: "x" }).eq("id", saved[0].id).select("id");
    expect(text.error?.code).toBe("42501");
    const assessedAt = await testUser
      .from("explanation_answers")
      .update({ assessed_at: new Date().toISOString() })
      .eq("id", saved[1].id)
      .select("id");
    expect(assessedAt.error?.code).toBe("42501");
    const deleted = await testUser.from("explanation_answers").delete().eq("id", saved[0].id).select("id");
    expect(deleted.error?.code).toBe("42501");
    const removedPractice = await testUser.from("explanation_practices").delete().eq("id", practice.id).select("id");
    expect(removedPractice.error?.code).toBe("42501");
    const changedPractice = await testUser
      .from("explanation_practices")
      .update({ question_ids: [q1.id] })
      .eq("id", practice.id)
      .select("id");
    expect(changedPractice.error?.code).toBe("42501");
    const after = await data.listExplanationPractices(courseId);
    if (after.status !== "ok") throw new Error("utilgjengelig");
    expect(after.value[1].answers[0]).toMatchObject({ selfAssessment: "noe", assessedAt: expect.any(String) });

    // Alt forsvinner med emnet (cascade).
    const removed = await testUser.from("courses").delete().eq("id", courseId);
    expect(removed.error).toBeNull();
    const practicesAfter = await testUser.from("explanation_practices").select("id").eq("course_id", courseId);
    expect(practicesAfter.data).toEqual([]);
    const answersAfter = await testUser.from("explanation_answers").select("id").eq("practice_id", practice.id);
    expect(answersAfter.data).toEqual([]);
  });

  // B2 i retroen for epic 5: hele flyten i en øving for hele emnet, med brukstilfellene og den ekte adapteren,
  // slik startsiden starter den (`startExplanationPracticeAction(courseId, null)`).
  it("går gjennom en øving for hele emnet med spørsmål fra flere delkapitler: start, svar, modellsvar, vurdering og ferdig", async () => {
    const service = createClient(url, required("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const code = `FH${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Hele emnet" }).select("id").single();
    expect(course.error).toBeNull();
    const courseId = course.data!.id;
    createdIds.push(courseId);
    const chapter = await testUser
      .from("chapters")
      .insert({ course_id: courseId, number: 1, title: "En" })
      .select("id")
      .single();
    expect(chapter.error).toBeNull();
    const subs = await testUser
      .from("subchapters")
      .insert([
        { chapter_id: chapter.data!.id, number: "1.1", position: 1, title: "Del en", note_text: "Notat" },
        { chapter_id: chapter.data!.id, number: "1.2", position: 2, title: "Del to", note_text: "Notat" },
      ])
      .select("id, number");
    expect(subs.error).toBeNull();
    const s1 = subs.data!.find((s) => s.number === "1.1")!.id;
    const s2 = subs.data!.find((s) => s.number === "1.2")!.id;

    const importer = new SupabaseDataSource(service, testUserId);
    const question = (text: string) => ({
      text,
      learningOutcomes: ["kunne forklare flyt"],
      points: [`Hovedpunkt for ${text}`],
      inputHash: "a".repeat(64),
      modelId: "claude-code/test",
      promptVersion: "forklaring.v1",
    });
    expect(await importer.replaceExplanationQuestions(s1, [question("En?"), question("To?")])).toMatchObject({ status: "ok" });
    expect(await importer.replaceExplanationQuestions(s2, [question("Tre?")])).toMatchObject({ status: "ok" });
    const data = new SupabaseDataSource(testUser, testUserId);
    const bySubchapter = new Map<string, string>();
    for (const sub of [s1, s2]) {
      const listed = await data.listExplanationQuestions(sub);
      if (listed.status !== "ok") throw new Error("spørsmålene kunne ikke leses");
      for (const q of listed.value) bySubchapter.set(q.id, sub);
    }

    // Startsiden: `null` gir en øving for hele emnet med spørsmålene fra begge delkapitlene.
    const started = await startExplanationPractice(data, courseId, null);
    if (started.status !== "ok") throw new Error(`øvingen ble ikke startet: ${started.status}`);
    const practices = await data.listExplanationPractices(courseId);
    if (practices.status !== "ok") throw new Error("utilgjengelig");
    expect(practices.value).toHaveLength(1);
    expect(practices.value[0]).toMatchObject({ id: started.practiceId, subchapterId: null });
    expect([...practices.value[0].questionIds].sort()).toEqual([...bySubchapter.keys()].sort());

    // Svar på hvert spørsmål, se modellsvaret og vurder, til øvingen er ferdig.
    const answered: string[] = [];
    for (let round = 1; round <= 3; round++) {
      const shown = await getExplanationPractice(data, courseId, started.practiceId);
      if (shown.status !== "ok" || shown.stage !== "question") throw new Error(`ventet spørsmål ${round}, fikk ${JSON.stringify(shown)}`);
      expect(shown.subchapter).toBeNull();
      expect(shown.question).toMatchObject({ number: round, total: 3 });
      const { questionId } = shown.question;
      expect(await answerExplanationQuestion(data, courseId, started.practiceId, questionId, ` Svar ${round}. `)).toEqual({
        status: "ok",
        saved: true,
      });
      const feedback = await getExplanationPractice(data, courseId, started.practiceId);
      if (feedback.status !== "ok" || feedback.stage !== "feedback") throw new Error(`ventet modellsvar ${round}`);
      expect(feedback.feedback).toMatchObject({ number: round, answerText: `Svar ${round}.` });
      expect(feedback.feedback.modelAnswer.points).toEqual([`Hovedpunkt for ${feedback.feedback.questionText}`]);
      expect(await assessExplanationAnswer(data, courseId, started.practiceId, feedback.feedback.answerId, "noe")).toEqual({
        status: "ok",
        saved: true,
      });
      answered.push(questionId);
    }
    const done = await getExplanationPractice(data, courseId, started.practiceId);
    expect(done).toMatchObject({ status: "ok", subchapter: null, stage: "done", answered: 3 });
    // Spørsmålene kom fra begge delkapitlene.
    expect(new Set(answered.map((id) => bySubchapter.get(id)))).toEqual(new Set([s1, s2]));

    // I databasen: tre svar i øvingen for hele emnet, alle vurdert.
    const after = await data.listExplanationPractices(courseId);
    if (after.status !== "ok") throw new Error("utilgjengelig");
    expect(after.value[0].answers).toHaveLength(3);
    expect(after.value[0].answers.every((a) => a.selfAssessment === "noe" && a.assessedAt !== null)).toBe(true);
  });
});
