import assert from "node:assert/strict";
import { test } from "node:test";
import { buckets, condense } from "./status.ts";

const MIN = 60_000;
const noon = Date.parse("2026-01-10T12:00:00Z");
/** A day of passing checks, `every` minutes apart, ending `last` minutes after noon. */
const monitor = (every, last) => ({
  recent: Array.from({ length: 1440 / every }, (_, i) => [(noon + (last - i * every) * MIN) / 1000, 100, "up"]),
  days: {},
});
const blanks = (list) => list.map((b, i) => (b.good ? null : i)).filter((i) => i !== null);
const day = (m, minute) => buckets(m, "24h", noon + minute * MIN);

test("a period without a check yet is left out until its check runs", () => {
  const before = day(monitor(5, -4), 1);
  const after = day(monitor(5, 1), 2);
  assert.deepEqual([before.length, blanks(before)], [48, []]);
  assert.deepEqual([after.length, blanks(after), after[47].good], [48, [], 1]);
});

test("an hourly check never leaves a blank bar", () => {
  for (const [last, minute] of [[-59, 0.5], [1, 2], [1, 31], [1, 59]]) {
    assert.deepEqual(blanks(condense(day(monitor(60, last), minute), 2)), [], `${minute} min past`);
  }
});

test("checks that stopped still show as blank", () => {
  assert.deepEqual(blanks(day(monitor(5, -61), 1)), [46, 47]);
});
