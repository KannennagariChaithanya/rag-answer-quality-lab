import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";

export interface Call {
  provider: "gemini" | "groq";
  model: string;
  system: string;
  user: string;
  schema: object;
}
interface Reply { text: string; finish: string; inputTokens: number; outputTokens: number }

/** The free daily allowance is used up. Finished calls are saved, so a later run carries on from here. */
export class LimitReached extends Error {}

const RESPONSES = "results/responses";
const ATTEMPTS = 6;
const TIMEOUT_MS = 90_000;
const LONGEST_WAIT_S = 120;
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

const key = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing: add it to .env`);
  return value;
};
let gemini: GoogleGenAI | undefined;
let groq: Groq | undefined;

async function send(c: Call): Promise<Reply> {
  if (c.provider === "gemini") {
    gemini ??= new GoogleGenAI({ apiKey: key("GEMINI_API_KEY") });
    const r = await gemini.models.generateContent({
      model: c.model,
      contents: c.user,
      config: {
        systemInstruction: c.system,
        responseMimeType: "application/json",
        responseJsonSchema: c.schema,
        httpOptions: { timeout: TIMEOUT_MS, retryOptions: { attempts: 1 } },
      },
    });
    const u = r.usageMetadata;
    return {
      text: r.text ?? "",
      finish: r.candidates?.[0]?.finishReason === "STOP" ? "stop" : String(r.candidates?.[0]?.finishReason),
      inputTokens: u?.promptTokenCount ?? 0,
      outputTokens: (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0),
    };
  }
  groq ??= new Groq({ apiKey: key("GROQ_API_KEY"), maxRetries: 0, timeout: TIMEOUT_MS });
  const r = await groq.chat.completions.create({
    model: c.model,
    temperature: 0,
    messages: [{ role: "system", content: c.system }, { role: "user", content: c.user }],
    response_format: { type: "json_schema", json_schema: { name: "reply", strict: true, schema: c.schema as Record<string, unknown> } },
  });
  return {
    text: r.choices[0].message.content ?? "",
    finish: r.choices[0].finish_reason,
    inputTokens: r.usage?.prompt_tokens ?? 0,
    outputTokens: r.usage?.completion_tokens ?? 0,
  };
}

/** Decide what a failed call means. Returns seconds to wait before retrying; throws if retrying is pointless. */
export function waitAfter(error: unknown, attempt: number, provider: string): number {
  const e = error as { status?: number; message?: string; headers?: Headers };
  const message = String(e.message ?? error);
  const backoff = Math.min(60, 5 * 2 ** attempt);
  if (e.status === 429) {
    const asked = Number(e.headers?.get?.("retry-after") ?? message.match(/retryDelay\W+([\d.]+)s/)?.[1] ?? NaN);
    if (/per ?day/i.test(message) || asked > LONGEST_WAIT_S) {
      throw new LimitReached(`${provider}: free daily limit reached${Number.isNaN(asked) ? "" : `, next request possible in ${Math.ceil(asked)}s`}`);
    }
    return Number.isNaN(asked) ? backoff : asked + 1;
  }
  // No status means a timeout or a dropped connection.
  if (e.status === undefined || e.status === 408 || e.status >= 500) return backoff;
  throw error;
}

async function sendWithRetry(c: Call): Promise<Reply> {
  for (let attempt = 0; ; attempt++) {
    try {
      const reply = await send(c);
      if (reply.finish !== "stop") throw new Error(`${c.model} stopped early: ${reply.finish}`);
      return reply;
    } catch (e) {
      if (e instanceof Error && /stopped early|is missing/.test(e.message)) throw e;
      const wait = waitAfter(e, attempt, c.provider);
      if (attempt + 1 >= ATTEMPTS) throw e;
      console.log(`  ${c.model}: ${(e as { status?: number }).status ?? "no reply"}, retrying in ${Math.ceil(wait)}s`);
      await sleep(wait);
    }
  }
}

// Calls in flight per provider. Groq's free tier allows 8,000 tokens a minute, so one at a time.
const LANES = { gemini: 3, groq: 1 };
const lanes: Record<Call["provider"], Promise<unknown>[]> = { gemini: [], groq: [] };
const started = { gemini: 0, groq: 0 };
const exhausted = new Map<string, LimitReached>();

/** Ask a model for JSON matching the schema. An identical call is answered from disk and costs nothing. */
export async function ask<T>(c: Call): Promise<T> {
  const id = createHash("sha256").update(JSON.stringify([c.model, c.system, c.user, c.schema])).digest("hex").slice(0, 16);
  const file = `${RESPONSES}/${c.model.replace("/", "_")}/${id}.json`;
  if (existsSync(file)) return JSON.parse(JSON.parse(readFileSync(file, "utf8")).reply.text);

  const lane = started[c.provider]++ % LANES[c.provider];
  const job = (lanes[c.provider][lane] ?? Promise.resolve()).then(async () => {
    const stop = exhausted.get(c.provider);
    if (stop) throw stop;
    try {
      const reply = await sendWithRetry(c);
      const data = JSON.parse(reply.text) as T;
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify({ ...c, date: new Date().toISOString(), reply }, null, 2) + "\n");
      return data;
    } catch (e) {
      if (e instanceof LimitReached) exhausted.set(c.provider, e);
      throw e;
    }
  });
  lanes[c.provider][lane] = job.catch(() => {});
  return job;
}
