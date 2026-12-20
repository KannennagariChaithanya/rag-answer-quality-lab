import assert from "node:assert/strict";
import { test } from "node:test";
import { LimitReached, waitAfter } from "./llm.ts";

const err = (status: number | undefined, message = "", headers?: Headers) => Object.assign(new Error(message), { status, headers });

test("a per-minute limit waits as long as the service asks", () => {
  assert.equal(waitAfter(err(429, "slow down", new Headers({ "retry-after": "7" })), 0, "groq"), 8);
  assert.equal(waitAfter(err(429, '"retryDelay":"31s"'), 0, "gemini"), 32);
});
test("a daily limit stops the run instead of waiting", () => {
  assert.throws(() => waitAfter(err(429, "GenerateRequestsPerDayPerProjectPerModel-FreeTier"), 0, "gemini"), LimitReached);
  assert.throws(() => waitAfter(err(429, "limit on tokens per day (TPD)"), 0, "groq"), LimitReached);
  assert.throws(() => waitAfter(err(429, "", new Headers({ "retry-after": "864" })), 0, "groq"), LimitReached);
});
test("overload and dropped connections are retried; a bad request is not", () => {
  assert.equal(waitAfter(err(503), 0, "gemini"), 5);
  assert.equal(waitAfter(err(undefined, "fetch failed"), 1, "gemini"), 10);
  assert.throws(() => waitAfter(err(400, "bad schema"), 0, "gemini"), /bad schema/);
});
