// Confirms both API keys work by listing models. Lists only; generates nothing. Never prints a key.
import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";

async function check(name: string, key: string | undefined, list: (key: string) => Promise<string[]>) {
  if (!key) return console.log(`${name}: no key in .env yet`), false;
  try {
    const models = await list(key);
    console.log(`${name}: key works, ${models.length} models available`);
    console.log("  " + models.filter((m) => /flash|gpt-oss/i.test(m)).join(", "));
    return true;
  } catch (e) {
    console.log(`${name}: request failed (status ${(e as { status?: number }).status ?? "unknown"})`);
    return false;
  }
}

const ok = [
  await check("Gemini", process.env.GEMINI_API_KEY, async (apiKey) => {
    const names: string[] = [];
    for await (const m of await new GoogleGenAI({ apiKey }).models.list()) names.push(m.name ?? "");
    return names;
  }),
  await check("Groq", process.env.GROQ_API_KEY, async (apiKey) =>
    (await new Groq({ apiKey }).models.list()).data.map((m) => m.id),
  ),
];
process.exitCode = ok.every(Boolean) ? 0 : 1;
