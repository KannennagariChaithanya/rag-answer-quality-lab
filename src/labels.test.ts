import assert from "node:assert/strict";
import { test } from "node:test";
import { agreement, sample, type Item } from "./labels.ts";

const item = (id: string, supported: boolean): Item => ({ id, question: "", passages: [], claim: { claim: id, reason: "", supported } });

test("the sample keeps every rejected claim, fills up to size, and is repeatable", () => {
  const items = Array.from({ length: 20 }, (_, i) => item(`q-${i}`, i % 5 !== 0));
  const a = sample(items, 10);
  assert.equal(a.length, 10);
  assert.equal(a.filter((i) => !i.claim.supported).length, 4);
  assert.deepEqual(sample([...items].reverse(), 10), a);
});

test("kappa matches a worked example, and is undefined when nobody disagrees on one class", () => {
  const pairs = (n: number, p: [boolean, boolean]) => Array.from({ length: n }, () => p);
  // 20 yes/yes, 5 yes/no, 10 no/yes, 15 no/no: observed 0.7, chance 0.5, kappa 0.4
  const r = agreement([...pairs(20, [true, true]), ...pairs(5, [true, false]), ...pairs(10, [false, true]), ...pairs(15, [false, false])]);
  assert.equal(r.same, 35);
  assert.ok(Math.abs(r.kappa! - 0.4) < 1e-9);
  assert.equal(agreement(pairs(5, [true, true])).kappa, null);
});
