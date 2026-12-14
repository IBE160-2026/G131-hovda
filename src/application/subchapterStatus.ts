// Status per delkapittel (AD-8), felles for kapittellisten og kapittelgjennomgangen. Leser bare.
import { hasNotes } from "@/domain/hasNotes";
import { quizReady, subchapterStatus } from "@/domain/summary";
import type { Chapter, DataSource, ReadResult, Subchapter } from "./dataSource";
import { subchapterInputHash } from "./summaryHash";

/**
 * Hashen regnes med samme funksjon som importen, så «utdatert» betyr det samme her som i
 * importutskriften. Uten notater trengs ingen hash. `readyInputHashes` har én hash per innholdstype.
 */
export async function statusOf(chapter: Chapter, sub: Subchapter, readyInputHashes: (string | null)[]) {
  const notes = hasNotes(sub.noteText);
  return subchapterStatus({
    hasNotes: notes,
    readyInputHashes,
    currentInputHash: notes ? await subchapterInputHash(chapter, sub.noteText) : "",
  });
}

/** ID-ene til delkapitlene i kapittelet der quizen kan tas nå (`quizReady`), med samme status som kapittellisten. */
export async function quizReadySubchapterIds(data: DataSource, chapter: Chapter): Promise<ReadResult<Set<string>>> {
  const ids = chapter.subchapters.map((s) => s.id);
  const [summaries, banks] = await Promise.all([data.listSummaryVersions(ids), data.listQuestionBanks(ids)]);
  if (summaries.status !== "ok") return summaries;
  if (banks.status !== "ok") return banks;
  const summaryById = new Map(summaries.value.map((s) => [s.subchapterId, s.latestReady?.inputHash ?? null]));
  const bankById = new Map(banks.value.map((b) => [b.subchapterId, b.latestReady?.inputHash ?? null]));
  const statuses = await Promise.all(
    chapter.subchapters.map((sub) => statusOf(chapter, sub, [summaryById.get(sub.id) ?? null, bankById.get(sub.id) ?? null])),
  );
  return { status: "ok", value: new Set(ids.filter((_, i) => quizReady(statuses[i]))) };
}
