import type { Doc } from "./corpus.ts";

export interface Chunk {
  id: string;
  docId: string;
  heading: string; // "Page title > Section > Subsection"
  text: string;
}

/** Break one over-long line at sentence ends, then at words if a sentence is still too long. */
function splitLine(line: string, max: number, count: (s: string) => number): string[] {
  if (count(line) <= max) return [line];
  const pack = (units: string[]): string[] => {
    const out: string[] = [];
    let cur = "";
    for (const u of units) {
      const next = cur ? `${cur} ${u}` : u;
      if (cur && count(next) > max) {
        out.push(cur);
        cur = u;
      } else cur = next;
    }
    if (cur) out.push(cur);
    return out;
  };
  return pack(line.split(/(?<=[.!?])\s+/)).flatMap((s) => (count(s) <= max ? [s] : pack(s.split(" "))));
}

/**
 * Fill chunks line by line up to maxTokens (heading included). A new section starts a new
 * chunk once the current one is at least half full, so tiny sections are merged.
 */
export function chunkDoc(doc: Doc, maxTokens: number, count: (s: string) => number): Chunk[] {
  const chunks: Chunk[] = [];
  const path: string[] = [];
  let lines: string[] = [];
  let used = 0;
  let heading = doc.title;
  let budget = maxTokens;

  const headingNow = () => [doc.title, ...path.filter(Boolean)].join(" > ");
  const open = () => {
    heading = headingNow();
    budget = Math.max(maxTokens - count(heading), Math.floor(maxTokens / 2));
    lines = [];
    used = 0;
  };
  const flush = () => {
    // A chunk holding only headings carries no information.
    if (lines.some((l) => !/^#+ /.test(l))) {
      chunks.push({ id: `${doc.id}#${chunks.length}`, docId: doc.id, heading, text: lines.join("\n") });
    }
  };

  open();
  for (const line of doc.text.split("\n")) {
    const h = line.match(/^(#+) (.*)$/);
    if (h) {
      const depth = h[1].length;
      path.length = Math.min(path.length, depth - 1);
      path[depth - 1] = h[2];
      if (used >= maxTokens / 2 || !lines.some((l) => !/^#+ /.test(l))) {
        flush();
        open();
        continue; // the heading is already in the chunk's heading path
      }
    }
    for (const piece of splitLine(line, budget, count)) {
      const n = count(piece);
      if (used + n > budget && lines.length > 0) {
        flush();
        open();
      }
      lines.push(piece);
      used += n;
    }
  }
  flush();
  return chunks;
}
