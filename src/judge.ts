import type { Chunk } from "./chunk.ts";
import { formatPassages } from "./answer.ts";
import { ask } from "./llm.ts";

export const JUDGE_MODEL = "openai/gpt-oss-120b";

export interface Claim { claim: string; reason: string; supported: boolean }

const object = (properties: object) => ({
  type: "object", properties, required: Object.keys(properties), additionalProperties: false,
});

/** Faithfulness: is each claim backed by the retrieved passages? The judge never sees the reference answer. */
export const judgeFaithfulness = (question: string, answer: string, passages: Chunk[]) =>
  ask<{ claims: Claim[] }>({
    provider: "groq", model: JUDGE_MODEL,
    schema: object({
      claims: { type: "array", items: object({ claim: { type: "string" }, reason: { type: "string" }, supported: { type: "boolean" } }) },
    }),
    system: `You check whether an answer is supported by the passages it was written from.
Split the answer into separate factual claims, each understandable on its own. For each claim, give a short reason, then set "supported" to true only if the passages state it or it follows directly from them (simple arithmetic is fine).
A claim is unsupported if the passages are about a different country, group of people or situation than the claim. Judge only against the passages, not your own knowledge.`,
    user: `Passages:\n\n${formatPassages(passages)}\n\nQuestion: ${question}\n\nAnswer to check: ${answer}`,
  });

/** Correctness: does the answer say what the reference answer says? */
export const judgeCorrectness = (question: string, reference: string, answer: string) =>
  ask<{ reason: string; correct: boolean }>({
    provider: "groq", model: JUDGE_MODEL,
    schema: object({ reason: { type: "string" }, correct: { type: "boolean" } }),
    system: `You compare an answer with a reference answer that is known to be right.
Give a short reason, then set "correct" to true only if the answer gives every key fact in the reference and contradicts none of them. Different wording is fine. Ignore extra details that the reference does not mention.`,
    user: `Question: ${question}\n\nReference answer: ${reference}\n\nAnswer to check: ${answer}`,
  });
