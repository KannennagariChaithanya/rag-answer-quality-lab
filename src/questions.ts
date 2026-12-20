import { readFileSync } from "node:fs";
import type { Chunk } from "./chunk.ts";
import { normalise } from "./corpus.ts";

export interface Quote { doc: string; quote: string }
export interface Question {
  id: string;
  type: "single" | "multi" | "unanswerable";
  split: "dev" | "test";
  /** What makes a deliberately harder question hard; absent on ordinary ones. */
  challenge?: string;
  question: string;
  answer: string;
  /** Every entry is needed to answer; within an entry, any one of the quotes will do. */
  evidence: Quote[][];
  verified: boolean;
}

export const loadQuestions = (file = "data/questions.json"): Question[] => JSON.parse(readFileSync(file, "utf8"));

const has = (c: Chunk, q: Quote) => c.docId === q.doc && normalise(c.text).includes(normalise(q.quote));

/** 1-based rank at which the last needed piece of evidence appears, or Infinity if one is missing. */
export function rankOfFullEvidence(evidence: Quote[][], ranked: Chunk[]): number {
  return Math.max(
    ...evidence.map((alternatives) => {
      const i = ranked.findIndex((c) => alternatives.some((q) => has(c, q)));
      return i < 0 ? Infinity : i + 1;
    }),
  );
}

/** Evidence that no chunk contains in full: the question could never be scored a hit. */
export const missingEvidence = (q: Question, chunks: Chunk[]) =>
  q.evidence.filter((alternatives) => !alternatives.some((e) => chunks.some((c) => has(c, e))));
