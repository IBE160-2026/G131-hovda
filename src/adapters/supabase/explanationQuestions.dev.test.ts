// Kjører `replace_explanation_questions` og `listExplanationQuestions` mot Supabase-prosjektet dev, med
// service role som importen (story 5.1), og sjekker at den innloggede eieren kan lese, men ikke skrive,
// sine forklaringsspørsmål. Kjøres bare med `npm run test:dev`, etter at migreringen
// 20261205130000_explanation_questions.sql er kjørt mot dev. Krever Supabase-nøklene og testkontoen
// (RLS_TEST_EMAIL og RLS_TEST_PASSWORD) i .env.local, og SUPABASE_SERVICE_ROLE_KEY i .env.local eller i
// .env.dev.local, som importen bruker mot dev.
// Testkontoen eier emnet, kapittelet og delkapittelet, og alt slettes med emnet til slutt.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { NewExplanationQuestion } from "@/application/dataSource";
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
const options = { auth: { persistSession: false, autoRefreshToken: false } };

const hashA = "a".repeat(64);
const hashB = "b".repeat(64);

function questions(texts: string[], inputHash = hashA): NewExplanationQuestion[] {
  return texts.map((text, i) => ({
    text,
    learningOutcomes: ["kunne beskrive dataflyt"],
    points: [`Punkt ${i + 1}.`, "Et punkt til."],
    inputHash,
    modelId: "claude-code/test-modell",
    promptVersion: "forklaring.v1",
  }));
}

type Row = { id: string; position: number; text: string; status: string; retired_at: string | null };

describe("replace_explanation_questions i dev", () => {
  const testUser: SupabaseClient = createClient(url, required("NEXT_PUBLIC_SUPABASE_ANON_KEY"), options);
  const service: SupabaseClient = createClient(url, required("SUPABASE_SERVICE_ROLE_KEY"), options);
  let testUserId = "";
  let courseId = "";
  let subchapterId = "";
  let data: SupabaseDataSource;

  beforeAll(async () => {
    const signIn = await testUser.auth.signInWithPassword({
      email: required("RLS_TEST_EMAIL"),
      password: required("RLS_TEST_PASSWORD"),
    });
    if (signIn.error || !signIn.data.user) throw new Error(`Testkontoen kom ikke inn: ${signIn.error?.message}`);
    testUserId = signIn.data.user.id;
    const code = `FX${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    const course = await testUser.from("courses").insert({ code, name: "Forklaring" }).select("id").single();
    if (course.error || !course.data) throw new Error(`Fikk ikke laget emnet: ${course.error?.message}`);
    courseId = course.data.id;
    const chapter = await testUser
      .from("chapters")
      .insert({ course_id: courseId, number: 1, title: "Kapittel" })
      .select("id")
      .single();
    if (chapter.error || !chapter.data) throw new Error(`Fikk ikke laget kapittelet: ${chapter.error?.message}`);
    const sub = await testUser
      .from("subchapters")
      .insert({ chapter_id: chapter.data.id, number: "1.1", position: 1, title: "Del", note_text: "Notat" })
      .select("id")
      .single();
    if (sub.error || !sub.data) throw new Error(`Fikk ikke laget delkapittelet: ${sub.error?.message}`);
    subchapterId = sub.data.id;
    data = new SupabaseDataSource(service, testUserId);
  });

  afterAll(async () => {
    // Kapittelet, delkapittelet og spørsmålene slettes med emnet (on delete cascade).
    if (courseId) await testUser.from("courses").delete().eq("id", courseId);
    await testUser.auth.signOut();
  });

  async function rows(): Promise<Row[]> {
    const { data: found, error } = await service
      .from("explanation_questions")
      .select("id, position, text, status, retired_at")
      .eq("subchapter_id", subchapterId)
      .order("created_at")
      .order("position");
    if (error || !found) throw new Error(`Fikk ikke lest spørsmålene: ${error?.message}`);
    return found as Row[];
  }

  async function active() {
    const listed = await data.listExplanationQuestions(subchapterId);
    if (listed.status !== "ok") throw new Error("utilgjengelig");
    return listed.value.filter((q) => q.status === "aktiv");
  }

  it("erstatter gjennom hele livsløpet, og sletter aldri noe", async () => {
    // Første import: 3 aktive med modellsvar, modell og versjon.
    expect(await data.replaceExplanationQuestions(subchapterId, questions(["En?", "To?", "Tre?"]))).toEqual({
      status: "ok",
      value: { added: 3, retired: 0 },
    });
    const first = await active();
    expect(first.map((q) => [q.position, q.text, q.subchapterId])).toEqual([
      [1, "En?", subchapterId],
      [2, "To?", subchapterId],
      [3, "Tre?", subchapterId],
    ]);
    expect(first[0]).toMatchObject({
      learningOutcomes: ["kunne beskrive dataflyt"],
      points: ["Punkt 1.", "Et punkt til."],
      inputHash: hashA,
      modelId: "claude-code/test-modell",
      promptVersion: "forklaring.v1",
      retiredAt: null,
    });

    // Nye spørsmål, også med samme tekst: alle de gamle trekkes tilbake med retired_at.
    expect(await data.replaceExplanationQuestions(subchapterId, questions(["En?", "Fire?", "Fem?"], hashB))).toEqual({
      status: "ok",
      value: { added: 3, retired: 3 },
    });
    const all = await rows();
    expect(all).toHaveLength(6);
    for (const q of first) {
      expect(all.find((r) => r.id === q.id)).toMatchObject({ status: "trukket", retired_at: expect.any(String) });
    }
    expect((await active()).map((q) => [q.text, q.inputHash])).toEqual([
      ["En?", hashB],
      ["Fire?", hashB],
      ["Fem?", hashB],
    ]);
    const listed = await data.listExplanationQuestions(subchapterId);
    expect(listed.status === "ok" && listed.value.map((q) => q.status)).toEqual([
      "aktiv",
      "aktiv",
      "aktiv",
      "trukket",
      "trukket",
      "trukket",
    ]);
  });

  it("avviser doble spørsmål og ugyldige spørsmål, og endrer ingenting", async () => {
    const before = await rows();
    expect(await data.replaceExplanationQuestions(subchapterId, questions(["Sju?", "sju?  "]))).toEqual({
      status: "unavailable",
    });
    expect(await data.replaceExplanationQuestions(subchapterId, questions(["Åtte?"], "ikke-hex"))).toEqual({
      status: "unavailable",
    });
    expect(
      await data.replaceExplanationQuestions(subchapterId, [{ ...questions(["Ni?"])[0], learningOutcomes: [] }]),
    ).toEqual({ status: "unavailable" });
    expect(await data.replaceExplanationQuestions(subchapterId, [])).toEqual({ status: "unavailable" });
    expect(await rows()).toEqual(before);
  });

  it("gir «unavailable» for et delkapittel som ikke er eierens, og endrer ingenting", async () => {
    const before = await rows();
    const other = new SupabaseDataSource(service, "00000000-0000-0000-0000-000000000000");
    expect(await other.replaceExplanationQuestions(subchapterId, questions(["Fremmed?"]))).toEqual({ status: "unavailable" });
    expect(await rows()).toEqual(before);
  });

  it("lar den innloggede eieren lese, men ikke skrive, sine forklaringsspørsmål", async () => {
    const owner = new SupabaseDataSource(testUser, testUserId);
    const read = await owner.listExplanationQuestions(subchapterId);
    expect(read.status === "ok" && read.value.map((q) => q.status)).toEqual([
      "aktiv",
      "aktiv",
      "aktiv",
      "trukket",
      "trukket",
      "trukket",
    ]);
    const before = await rows();
    expect(await owner.replaceExplanationQuestions(subchapterId, questions(["Eget?"]))).toEqual({ status: "unavailable" });
    const updated = await testUser
      .from("explanation_questions")
      .update({ text: "x" })
      .eq("subchapter_id", subchapterId)
      .select("id");
    expect(updated.error?.code).toBe("42501");
    const deleted = await testUser.from("explanation_questions").delete().eq("subchapter_id", subchapterId).select("id");
    expect(deleted.error?.code).toBe("42501");
    expect(await rows()).toEqual(before);
  });
});
