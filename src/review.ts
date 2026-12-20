// Question review sheet.
//   npm run review            write data/question-review.md
//   npm run review -- --apply copy the ticked boxes back into data/questions.json
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { loadQuestions } from "./questions.ts";

const SHEET = "data/question-review.md";
const SHA = readFileSync("corpus/SOURCE.md", "utf8").match(/[0-9a-f]{40}/)![0];
const link = (doc: string) =>
  `https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/${SHA}/content/handbook/${doc.replace("__index", "/_INDEX").replaceAll("_", "/").replace("//INDEX", "/_index")}.md?plain=1`;
const questions = loadQuestions();

if (process.argv.includes("--apply")) {
  const ticked = new Set([...readFileSync(SHEET, "utf8").matchAll(/^- \[[xX]\] \*\*(\w+)\*\*/gm)].map((m) => m[1]));
  for (const q of questions) q.verified = ticked.has(q.id);
  writeFileSync("data/questions.json", JSON.stringify(questions, null, 2) + "\n");
  console.log(`${ticked.size} of ${questions.length} questions marked as verified`);
} else {
  if (existsSync(SHEET) && /^- \[[xX]\]/m.test(readFileSync(SHEET, "utf8"))) {
    throw new Error(`${SHEET} has ticked boxes. Run "npm run review -- --apply" first, or delete the file.`);
  }
  const entry = (q: (typeof questions)[number]) =>
    [
      `- [${q.verified ? "x" : " "}] **${q.id}** (${q.split}${q.challenge ? `, harder: ${q.challenge}` : ""}) ${q.question}`,
      `  - Answer: ${q.answer}`,
      ...q.evidence.map((alts) => "  - Source: " + alts.map((e) => `[${e.doc}](${link(e.doc)}): "${e.quote}"`).join(" *or* ")),
    ].join("\n");
  const section = (title: string, type: string, hint: string) =>
    `## ${title}\n\n${hint}\n\n${questions.filter((q) => q.type === type).map(entry).join("\n\n")}\n`;
  writeFileSync(
    SHEET,
    `# Question review

Tick a box (\`[x]\`) when the question is clear and the answer is right. Leave it blank if something is wrong.
Then run \`npm run review -- --apply\`.

${section("One fact", "single", "Does the source quote support the answer, and is it the only correct answer?")}
${section("Several documents", "multi", "Are all the listed sources needed, and is the comparison right?")}
${section("No answer in the documents", "unanswerable", "Search the corpus folder: is the answer really missing?")}`,
  );
  console.log(`Wrote ${SHEET}`);
}
