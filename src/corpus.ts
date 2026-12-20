import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface Doc {
  id: string; // file name without .md
  title: string;
  text: string; // cleaned: one block per line, headings keep their leading #s
}

/** Turn handbook markdown (Hugo shortcodes, HTML, links) into plain lines of text. */
export function cleanMarkdown(raw: string): { title: string; text: string } {
  const src = raw.replace(/\r\n/g, "\n");
  const front = src.match(/^---\n([\s\S]*?)\n---\n/);
  const title = front?.[1].match(/^title:\s*["']?(.*?)["']?\s*$/m)?.[1] ?? "Untitled";
  const body = (front ? src.slice(front[0].length) : src)
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/g, "")
    .replace(/\{\{[%<][\s\S]*?[%>]\}\}/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, "$1")
    .replace(/<\/?[a-zA-Z][^>\n]*>/g, "")
    .replace(/\*\*|__/g, "")
    .replace(/\\([-+.>*_])/g, "$1");
  const text = body
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l !== "" && !/^[-|: ]+$/.test(l))
    .join("\n");
  return { title, text };
}

export function loadCorpus(dir = "corpus"): Doc[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md") && f !== "SOURCE.md")
    .sort()
    .map((f) => ({ id: f.slice(0, -3), ...cleanMarkdown(readFileSync(join(dir, f), "utf8")) }));
}

/** Whitespace-insensitive form used to check whether a gold quote is inside a chunk. */
export const normalise = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
