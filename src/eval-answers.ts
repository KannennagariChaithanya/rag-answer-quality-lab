// Answers every question with and without the documents, then scores the answers.
import { existsSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { ANSWER_MODEL, answerFromDocs, answerFromMemory, loadRetriever, SETUPS } from "./answer.ts";
import { JUDGE_MODEL, judgeCorrectness, judgeFaithfulness } from "./judge.ts";
import { LimitReached } from "./llm.ts";
import { loadQuestions, rankOfFullEvidence, type Question } from "./questions.ts";

const { values } = parseArgs({ options: { split: { type: "string", default: "dev" }, setup: { type: "string", default: "main" } } });
const split = values.split;
if (split !== "dev" && split !== "test") throw new Error("--split must be dev or test");
const setupName = values.setup;
if (setupName !== "main" && setupName !== "weak") throw new Error("--setup must be main or weak");
const setup = SETUPS[setupName];
const questions = loadQuestions().filter((q) => q.split === split);
const unverified = questions.filter((q) => !q.verified).length;
if (split === "test" && unverified) {
  throw new Error(`${unverified} test questions are not verified yet. Review them first, so the test set is only used once.`);
}

const retrieve = await loadRetriever(setup);

type Result = Awaited<ReturnType<typeof evaluate>>;

async function evaluate(q: Question) {
  const passages = await retrieve(q.question);
  const answerable = q.type !== "unanswerable";
  const correct = async (a: { answerable: boolean; answer: string }) =>
    answerable && a.answerable ? (await judgeCorrectness(q.question, q.answer, a.answer)).correct : a.answerable === answerable;

  const withDocs = async () => {
    const reply = await answerFromDocs(q.question, passages);
    const [claims, ok] = await Promise.all([
      reply.answerable ? judgeFaithfulness(q.question, reply.answer, passages).then((r) => r.claims) : [],
      correct(reply),
    ]);
    return { reply, claims, ok };
  };
  const withoutDocs = async () => {
    const reply = await answerFromMemory(q.question);
    return { reply, ok: await correct(reply) };
  };
  const [docs, memory] = await Promise.all([withDocs(), withoutDocs()]);
  const found = answerable ? rankOfFullEvidence(q.evidence, passages) <= setup.topK : null;
  return { q, found, docs, memory, passages };
}

const settled = await Promise.allSettled(questions.map(evaluate));
const failed = settled.filter((s) => s.status === "rejected").map((s) => s.reason);
const other = failed.find((e) => !(e instanceof LimitReached));
if (other) throw other;
if (failed.length) {
  console.log(`${[...new Set(failed.map((e) => e.message))].join("; ")}.`);
  console.log(`${questions.length - failed.length} of ${questions.length} questions are finished and saved. Run the same command later to continue.`);
  // Not process.exit(): on Windows that can crash Node while connections are still closing.
  process.exitCode = 2;
} else {
  writeReport(settled.map((s) => (s as PromiseFulfilledResult<Result>).value));
}

function writeReport(results: Result[]) {
  const tally = (rs: Result[], test: (r: Result) => boolean) => `${rs.filter(test).length}/${rs.length}`;
  const can = results.filter((r) => r.q.type !== "unanswerable");
  const cannot = results.filter((r) => r.q.type === "unanswerable");
  const answered = results.filter((r) => r.docs.reply.answerable);
  const claims = answered.flatMap((r) => r.docs.claims);

  const cause = (r: Result) =>
    r.q.type === "unanswerable" ? "answered although the documents do not say"
    : !r.found ? (r.docs.reply.answerable ? "retrieval missed evidence; answered anyway" : "retrieval missed evidence; declined")
    : r.docs.reply.answerable ? "evidence was found; answer is wrong or incomplete" : "evidence was found; declined";
  const cellText = (s: string) => s.replace(/\s+/g, " ").replaceAll("|", "\\|");
  const wrong = results.filter((r) => !r.docs.ok);
  const unsupported = answered.flatMap((r) => r.docs.claims.filter((c) => !c.supported).map((c) => ({ id: r.q.id, ...c })));

  const hard = results.filter((r) => r.q.challenge);
  const harder = hard.length ? `| Right on the harder questions (also counted above) | ${tally(hard, (r) => r.docs.ok)} | ${tally(hard, (r) => r.memory.ok)} |\n` : "";
  const name = `answers-${split}${setupName === "main" ? "" : "-weak-search"}`;

const report = `# Answer results (${split} questions${setupName === "main" ? "" : ", weak search"})

Answers: ${ANSWER_MODEL}. Judge: ${JUDGE_MODEL}. Search: ${setup.method}, ${setup.chunkTokens}-token chunks, top ${setup.topK}.
${unverified ? `\n**Draft:** ${unverified} of ${questions.length} questions have not been checked by a person yet.\n` : ""}${existsSync("results/judge-check-test.md") ? "" : "\n**Not yet validated:** the judge has not been compared with human labels.\n"}
| Measure | With documents | Without documents |
|---|---|---|
| Correct, one fact | ${[(r: Result) => r.docs.ok, (r: Result) => r.memory.ok].map((f) => tally(can.filter((r) => r.q.type === "single"), f)).join(" | ")} |
| Correct, several documents | ${[(r: Result) => r.docs.ok, (r: Result) => r.memory.ok].map((f) => tally(can.filter((r) => r.q.type === "multi"), f)).join(" | ")} |
| Declined when there is no answer | ${tally(cannot, (r) => r.docs.ok)} | ${tally(cannot, (r) => r.memory.ok)} |
${harder}| All evidence retrieved | ${tally(can, (r) => r.found === true)} | - |
| Faithful claims | ${claims.filter((c) => c.supported).length}/${claims.length} | - |
| Fully faithful answers | ${tally(answered, (r) => r.docs.claims.every((c) => c.supported))} | - |

## Wrong answers

${wrong.length ? `| Question | Cause | Expected | Got |\n|---|---|---|---|\n${wrong.map((r) => `| ${r.q.id}: ${cellText(r.q.question)}${r.q.challenge ? ` *(${r.q.challenge})*` : ""} | ${cause(r)} | ${cellText(r.q.answer)} | ${cellText(r.docs.reply.answer)} |`).join("\n")}` : "None."}

## Unsupported claims

${unsupported.length ? `| Question | Claim | Judge's reason |\n|---|---|---|\n${unsupported.map((c) => `| ${c.id} | ${cellText(c.claim)} | ${cellText(c.reason)} |`).join("\n")}` : "None."}
`;
  writeFileSync(`results/${name}.md`, report);
  writeFileSync(`results/${name}.json`, JSON.stringify(results, null, 2) + "\n");
  console.log("\n" + report);
}
