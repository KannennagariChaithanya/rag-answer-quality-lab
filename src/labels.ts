// Compares the AI judge with a person.
//   npm run labels -- --split test           write a sheet of claims, without the judge's verdicts
//   npm run labels -- --split test --score   compare your labels with the judge
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { formatPassages } from "./answer.ts";
import type { Chunk } from "./chunk.ts";
import type { Claim } from "./judge.ts";

export interface Item { id: string; question: string; passages: Chunk[]; claim: Claim }
interface Saved { q: { id: string; question: string }; docs: { claims: Claim[] }; passages: Chunk[] }

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

/** Every claim the judge rejected, topped up with a repeatable random pick of accepted ones, in mixed order. */
export function sample(items: Item[], size: number): Item[] {
  const mixed = [...items].sort((a, b) => (hash(a.id + a.claim.claim) < hash(b.id + b.claim.claim) ? -1 : 1));
  const rejected = mixed.filter((i) => !i.claim.supported);
  const chosen = new Set([...rejected, ...mixed.filter((i) => i.claim.supported)].slice(0, size));
  return mixed.filter((i) => chosen.has(i));
}

/** Pairs of [judge, person]. Kappa is agreement beyond chance: 1 is perfect, 0 is no better than guessing. */
export function agreement(pairs: [boolean, boolean][]) {
  const n = pairs.length;
  const same = pairs.filter(([a, b]) => a === b).length;
  const pa = pairs.filter(([a]) => a).length / n;
  const pb = pairs.filter(([, b]) => b).length / n;
  const chance = pa * pb + (1 - pa) * (1 - pb);
  return { n, same, kappa: chance === 1 ? null : (same / n - chance) / (1 - chance) };
}

function main() {
  const { values } = parseArgs({ options: { split: { type: "string", default: "dev" }, score: { type: "boolean", default: false } } });
  const sheet = `data/labels-${values.split}.md`;
  const saved: Saved[] = JSON.parse(readFileSync(`results/answers-${values.split}.json`, "utf8"));
  const items = sample(
    saved.flatMap((r) => r.docs.claims.map((claim, i) => ({ id: `${r.q.id}-${i + 1}`, question: r.q.question, passages: r.passages, claim }))),
    40,
  );

  if (!values.score) {
    if (existsSync(sheet)) throw new Error(`${sheet} already exists. Delete it if you want to start again.`);
    const entry = (i: Item) =>
      `## ${i.id}\n\nQuestion: ${i.question}\n\nClaim: **${i.claim.claim}**\n\nLabel ${i.id}: \n\n<details><summary>Passages</summary>\n\n${formatPassages(i.passages).replace(/^#+ /gm, "")}\n\n</details>\n`;
    writeFileSync(sheet, `# Is each claim supported by its passages?

Write \`yes\` or \`no\` after each "Label". Use only the passages shown, not what you know or think is likely.
Say \`no\` if the passages are about another country, group or situation than the claim.

${items.map(entry).join("\n")}`);
    return console.log(`Wrote ${sheet} with ${items.length} claims`);
  }

  const labels = new Map([...readFileSync(sheet, "utf8").matchAll(/^Label (\S+): *(yes|no)\b/gim)].map((m) => [m[1], m[2].toLowerCase() === "yes"]));
  const done = items.filter((i) => labels.has(i.id));
  if (!done.length) throw new Error(`No labels filled in yet in ${sheet}`);
  const { n, same, kappa } = agreement(done.map((i) => [i.claim.supported, labels.get(i.id)!]));
  const accepted = done.filter((i) => i.claim.supported);
  const rejected = done.filter((i) => !i.claim.supported);
  const agree = (xs: Item[]) => `${xs.filter((i) => labels.get(i.id) === i.claim.supported).length}/${xs.length}`;
  const report = `# Judge compared with a person (${values.split} questions)

${n} of ${items.length} claims labelled. Every claim the judge rejected is included, so this is not a random sample.

| Measure | Result |
|---|---|
| Same verdict | ${same}/${n} |
| Judge said supported, person agreed | ${agree(accepted)} |
| Judge said unsupported, person agreed | ${agree(rejected)} |
| Cohen's kappa | ${kappa === null ? "not defined (all verdicts are the same)" : kappa.toFixed(2)} |

## Disagreements

${done.filter((i) => labels.get(i.id) !== i.claim.supported).map((i) => `- **${i.id}** ${i.claim.claim} Judge: ${i.claim.supported ? "supported" : "unsupported"} (${i.claim.reason})`).join("\n") || "None."}
`;
  writeFileSync(`results/judge-check-${values.split}.md`, report);
  console.log(report);
}
if (import.meta.main) main();
