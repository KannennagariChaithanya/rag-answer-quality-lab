import { chunkDoc, type Chunk } from "./chunk.ts";
import { loadCorpus } from "./corpus.ts";
import { embedPassages, embedQueries, loadTokenCounter } from "./embed.ts";
import { ask } from "./llm.ts";
import { buildIndex, indexedText, type Method } from "./search.ts";

export const ANSWER_MODEL = "gemini-3.5-flash-lite";
export interface Setup { chunkTokens: number; method: Method; topK: number }
/** Search set-ups, picked on the dev questions: the best one, and the weakest one for comparison. */
export const SETUPS: Record<"main" | "weak", Setup> = {
  main: { chunkTokens: 400, method: "hybrid", topK: 5 },
  weak: { chunkTokens: 160, method: "keyword", topK: 5 },
};

export interface Answer { answerable: boolean; answer: string; citations: number[] }

const schema = {
  type: "object",
  properties: {
    answerable: { type: "boolean" },
    answer: { type: "string" },
    citations: { type: "array", items: { type: "integer" } },
  },
  required: ["answerable", "answer", "citations"],
  additionalProperties: false,
};

const WITH_DOCS = `You answer questions about GitLab's employee handbook using only the numbered passages you are given.
Answer in one or two sentences, including any amount, limit or condition that matters, and list the numbers of the passages you used in "citations".
If the passages do not contain the answer, set "answerable" to false, say what is missing in "answer", and leave "citations" empty. Do not fill gaps from your own knowledge.`;

const WITHOUT_DOCS = `You answer questions about GitLab's employee handbook from what you already know.
Answer in one or two sentences, including any amount, limit or condition that matters. Leave "citations" empty.
If you do not know the answer, set "answerable" to false rather than guessing.`;

export const formatPassages = (chunks: Chunk[]) =>
  chunks.map((c, i) => `[${i + 1}] ${c.heading}\n${c.text}`).join("\n\n");

export async function loadRetriever(setup: Setup = SETUPS.main) {
  const count = await loadTokenCounter();
  const chunks = loadCorpus().flatMap((d) => chunkDoc(d, setup.chunkTokens, count));
  const search = buildIndex(chunks, await embedPassages(chunks.map(indexedText)));
  return async (question: string) =>
    search(question, (await embedQueries([question]))[0], setup.method, setup.topK);
}

export const answerFromDocs = (question: string, passages: Chunk[]) =>
  ask<Answer>({
    provider: "gemini", model: ANSWER_MODEL, schema, system: WITH_DOCS,
    user: `Passages:\n\n${formatPassages(passages)}\n\nQuestion: ${question}`,
  });

export const answerFromMemory = (question: string) =>
  ask<Answer>({ provider: "gemini", model: ANSWER_MODEL, schema, system: WITHOUT_DOCS, user: `Question: ${question}` });
