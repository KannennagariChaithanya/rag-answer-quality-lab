import assert from "node:assert/strict";
import { test } from "node:test";
import { chunkDoc, type Chunk } from "./chunk.ts";
import { cleanMarkdown } from "./corpus.ts";
import { rankOfFullEvidence } from "./questions.ts";
import { bm25, fuse, rank } from "./search.ts";

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const chunk = (docId: string, text: string): Chunk => ({ id: text, docId, heading: "", text });

test("cleaning keeps the words and drops markup", () => {
  const { title, text } = cleanMarkdown('---\ntitle: "Leave"\n---\n{{% alert %}}\n- **Pay:** see [the page](/a/(b)/c)\n|---|---|\n<summary>Dates</summary>\n');
  assert.equal(title, "Leave");
  assert.equal(text, "- Pay: see the page\nDates");
});

test("chunks respect the limit, lose no body text, and carry their heading path", () => {
  const body = Array.from({ length: 30 }, (_, i) => `line ${i} has five words`);
  const doc = { id: "d", title: "Page", text: ["## One", ...body.slice(0, 15), "## Two", ...body.slice(15)].join("\n") };
  const chunks = chunkDoc(doc, 40, words);
  assert.ok(chunks.every((c) => words(c.heading) + words(c.text) <= 40));
  for (const l of body) assert.ok(chunks.some((c) => c.text.includes(l)), l);
  assert.equal(chunks[0].heading, "Page > One");
  assert.equal(chunks.at(-1)!.heading, "Page > Two");
});

test("a single very long line is split rather than kept oversized", () => {
  const chunks = chunkDoc({ id: "d", title: "P", text: "word ".repeat(100).trim() }, 20, words);
  assert.ok(chunks.length > 4 && chunks.every((c) => words(c.text) <= 20));
});

test("bm25 prefers the document with the rarer matching word", () => {
  const score = bm25(["leave policy belgium", "leave policy japan", "leave policy"]);
  assert.equal(rank(score("leave japan"))[0], 1);
});

test("fusion rewards agreement between rankings", () => {
  assert.equal(fuse([[0, 1, 2], [2, 1, 0], [1, 0, 2]], 3)[0], 1);
});

test("a hit needs all evidence, from the right document", () => {
  const ranked = [chunk("a", "x one"), chunk("b", "two"), chunk("c", "one")];
  assert.equal(rankOfFullEvidence([[{ doc: "a", quote: "ONE" }], [{ doc: "b", quote: "two" }]], ranked), 2);
  assert.equal(rankOfFullEvidence([[{ doc: "b", quote: "one" }]], ranked), Infinity);
  assert.equal(rankOfFullEvidence([[{ doc: "z", quote: "q" }, { doc: "c", quote: "one" }]], ranked), 3);
});
