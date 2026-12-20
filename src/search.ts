import type { Chunk } from "./chunk.ts";

export type Method = "keyword" | "vector" | "hybrid";
export const METHODS: Method[] = ["keyword", "vector", "hybrid"];

const STOP = new Set(
  "a an and are as at be by can do does for from how i if in is it its my of on or that the their they this to was what when which who will with you your".split(" "),
);
export const tokenize = (s: string) =>
  (s.toLowerCase().replace(/(\d),(?=\d)/g, "$1").match(/[\p{L}\p{N}]+/gu) ?? []).filter((t) => !STOP.has(t));

/** What both search methods index: the heading path plus the text. */
export const indexedText = (c: Chunk) => `${c.heading}\n${c.text}`;

/** Okapi BM25. Returns one score per document. */
export function bm25(texts: string[], k1 = 1.2, b = 0.75): (query: string) => number[] {
  const docs = texts.map(tokenize);
  const avg = docs.reduce((s, d) => s + d.length, 0) / docs.length;
  const postings = new Map<string, Map<number, number>>();
  docs.forEach((d, i) => {
    for (const t of d) {
      const p = postings.get(t) ?? new Map<number, number>();
      p.set(i, (p.get(i) ?? 0) + 1);
      postings.set(t, p);
    }
  });
  return (query) => {
    const scores = new Array<number>(docs.length).fill(0);
    for (const t of new Set(tokenize(query))) {
      const p = postings.get(t);
      if (!p) continue;
      const idf = Math.log(1 + (docs.length - p.size + 0.5) / (p.size + 0.5));
      for (const [i, tf] of p) {
        scores[i] += (idf * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * docs[i].length) / avg));
      }
    }
    return scores;
  };
}

/** Indices from best to worst; ties keep corpus order so results are repeatable. */
export const rank = (scores: number[]) => scores.map((_, i) => i).sort((x, y) => scores[y] - scores[x] || x - y);

/** Reciprocal rank fusion of several rankings, looking at the top `depth` of each. */
export function fuse(rankings: number[][], size: number, k = 60, depth = 50): number[] {
  const scores = new Array<number>(size).fill(0);
  for (const r of rankings) r.slice(0, depth).forEach((i, pos) => (scores[i] += 1 / (k + pos + 1)));
  return rank(scores);
}

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

export function buildIndex(chunks: Chunk[], vectors: number[][]) {
  const keyword = bm25(chunks.map(indexedText));
  return (query: string, queryVector: number[], method: Method, k: number): Chunk[] => {
    const kw = () => rank(keyword(query));
    const vec = () => rank(vectors.map((v) => dot(v, queryVector)));
    const order = method === "keyword" ? kw() : method === "vector" ? vec() : fuse([kw(), vec()], chunks.length);
    return order.slice(0, k).map((i) => chunks[i]);
  };
}
