// Ask one question: npm run ask -- "How much can I spend on a hotel?"
import { answerFromDocs, loadRetriever } from "./answer.ts";

const question = process.argv.slice(2).join(" ").trim();
if (!question) throw new Error('Usage: npm run ask -- "your question"');
const passages = await (await loadRetriever())(question);
const { answer, citations } = await answerFromDocs(question, passages);
console.log(`\n${answer}\n`);
for (const n of citations) if (passages[n - 1]) console.log(`[${n}] ${passages[n - 1].heading}`);
