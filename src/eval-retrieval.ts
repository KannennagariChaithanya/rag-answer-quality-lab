// Compares search methods and chunk sizes by retrieval hit-rate. Runs locally; needs no API key.
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { chunkDoc } from "./chunk.ts";
import { loadCorpus } from "./corpus.ts";
import { embedPassages, embedQueries, loadTokenCounter, MAX_TOKENS } from "./embed.ts";
import { loadQuestions, missingEvidence, rankOfFullEvidence } from "./questions.ts";
import { buildIndex, indexedText, METHODS } from "./search.ts";

const { values } = parseArgs({ options: { split: { type: "string", default: "dev" } } });
const split = values.split;
if (split !== "dev" && split !== "test") throw new Error("--split must be dev or test");

const SIZES = [160, 400];
const KS = [1, 3, 5];
const docs = loadCorpus();
const count = await loadTokenCounter();
const all = loadQuestions();
const questions = all.filter((q) => q.split === split && q.type !== "unanswerable");
const queryVectors = await embedQueries(questions.map((q) => q.question));

const rows: string[] = [];
const misses: string[] = [];
for (const size of SIZES) {
  const chunks = docs.flatMap((d) => chunkDoc(d, size, count));
  const broken = all.filter((q) => missingEvidence(q, chunks).length > 0).map((q) => q.id);
  if (broken.length) throw new Error(`Chunk size ${size}: evidence quote not found in any chunk for ${broken.join(", ")}`);
  const longest = Math.max(...chunks.map((c) => count(indexedText(c))));
  console.log(`${docs.length} documents, ${chunks.length} chunks of up to ${size} tokens (longest ${longest}; model limit ${MAX_TOKENS})`);
  const search = buildIndex(chunks, await embedPassages(chunks.map(indexedText)));

  for (const method of METHODS) {
    const ranks = questions.map((q, i) => rankOfFullEvidence(q.evidence, search(q.question, queryVectors[i], method, 5)));
    const cell = (type: string, k: number) => {
      const r = ranks.filter((_, i) => questions[i].type === type);
      return `${r.filter((x) => x <= k).length}/${r.length}`;
    };
    rows.push(`| ${size} | ${method} | ${KS.map((k) => cell("single", k)).join(" | ")} | ${[3, 5].map((k) => cell("multi", k)).join(" | ")} |`);
    const missed = questions.filter((_, i) => ranks[i] > 5).map((q) => q.id);
    misses.push(`- ${size} tokens, ${method}: ${missed.join(", ") || "none"}`);
  }
}

const unverified = questions.filter((q) => !q.verified).length;
const report = `# Retrieval results (${split} questions)

A hit means **every** passage needed to answer is in the top k chunks.
${unverified ? `\n**Draft:** ${unverified} of ${questions.length} questions have not been checked by a person yet.\n` : ""}
| Chunk size (tokens) | Search | Single @1 | Single @3 | Single @5 | Multi @3 | Multi @5 |
|---|---|---|---|---|---|---|
${rows.join("\n")}

Missed in the top 5:

${misses.join("\n")}
`;
writeFileSync(`results/retrieval-${split}.md`, report);
console.log("\n" + report);
