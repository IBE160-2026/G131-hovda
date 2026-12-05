// Kjører `npm run innhold:hash` mot de ekte filene. Kommandoen leser ingen database.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const tsx = resolve("node_modules/tsx/dist/cli.mjs");

function run(args: string[]) {
  return spawnSync(process.execPath, [tsx, "scripts/contentHashes.ts", ...args], { encoding: "utf8" });
}

describe("npm run innhold:hash", () => {
  it("skriver én linje per delkapittel med notater, per gjennomgangsspørsmål, per forklaringsdelkapittel og for KI-spørsmålene, de samme hashene som i innholdsfilen", () => {
    const result = run(["IBE430", "1"]);
    expect(result.status).toBe(0);
    const all = result.stdout.trim().split(/\r?\n/);
    // Til slutt hashen for KI-spørsmålene, én for hele seksjonen.
    expect(all.at(-1)).toMatch(/^ki-gjennomgang [0-9a-f]{64}$/);
    const lines = all.filter(
      (l) => !l.startsWith("spørsmål ") && !l.startsWith("ki-gjennomgang ") && !l.startsWith("forklaring "),
    );
    const questions = all.filter((l) => l.startsWith("spørsmål ")).map((l) => l.slice("spørsmål ".length));
    const explanations = all.filter((l) => l.startsWith("forklaring ")).map((l) => l.slice("forklaring ".length));
    expect(lines.map((l) => l.split(" ")[0])).toEqual(["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"]);
    // Én hash for forklaringsspørsmålene per delkapittel med notater, ulik hashen for sammendraget.
    expect(explanations.map((l) => l.split(" ")[0])).toEqual(["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"]);
    expect(explanations.every((l) => /^\d+\.\d+ [0-9a-f]{64}$/.test(l))).toBe(true);
    expect(explanations.some((l) => lines.includes(l))).toBe(false);
    expect(questions.map((l) => l.split(" ")[0])).toEqual(Array.from({ length: 29 }, (_, i) => String(i + 1)));
    const content = readFileSync("G131-hovda/notater/IBE430/kapittel-1.innhold.md", "utf8");
    const hashesIn = (section: string, heading = String.raw`\d+\.\d+ [^\r\n]*`) =>
      [...section.matchAll(new RegExp(String.raw`^### (${heading})\r?\n<!-- inputHash: ([0-9a-f]{64}) -->\r?$`, "gm"))].map(
        (m) => `${m[1].split(" ")[0]} ${m[2]}`,
      );
    // Begge seksjonene bruker samme hash per delkapittel.
    const [summaries, rest] = content.split(/^## Quizspørsmål\r?$/m);
    const [quiz, answers] = rest.split(/^## Modellsvar\r?$/m);
    expect(lines).toEqual(hashesIn(summaries));
    expect(lines).toEqual(hashesIn(quiz));
    expect(questions).toEqual(hashesIn(answers, String.raw`\d+ [^\r\n]*`));
  }, 20000);

  it("viser bruken og gir kode 1 med feil argumenter", () => {
    const result = run(["IBE430"]);
    expect(result.stderr).toContain("Bruk: npm run innhold:hash -- <EMNE> <n>");
    expect(result.status).toBe(1);
  }, 20000);
});
