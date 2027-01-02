import assert from "node:assert/strict";
import { test } from "node:test";
import { checkFeeds } from "../trigger/feeds.mjs";
import { feedResult } from "./feeds.mjs";

/** Stands in for the reply a Worker gets when it opens a WebSocket. */
const reply = (event) => {
  const webSocket = new EventTarget();
  webSocket.accept = () => event && queueMicrotask(() => webSocket.dispatchEvent(new Event(event)));
  webSocket.close = () => {};
  return { status: 101, headers: new Headers(), webSocket };
};
const replies = {
  "https://good/": () => reply("message"),
  "https://silent/": () => reply(null),
  "https://closing/": () => reply("close"),
  "https://broken/": () => ({ status: 502, headers: new Headers(), webSocket: null }),
  "https://blocked/": () => ({ status: 403, headers: new Headers({ "cf-mitigated": "challenge" }), webSocket: null }),
};
const check = (t, ...names) => {
  t.mock.method(console, "error", () => {});
  return checkFeeds(names.map((n) => `wss://${n}/`), async (url) => replies[url](), { waitMs: 1, timeoutMs: 20 });
};

test("feeds are up only when every one of them sends data", async (t) => {
  assert.match(await check(t, "good", "good"), /^up \d+$/);
  for (const bad of ["silent", "closing", "broken"]) assert.equal(await check(t, "good", bad), "down");
  assert.equal(await check(t, "good", "blocked"), "blocked");
  assert.equal(await check(t, "blocked", "broken"), "down");
});

test("a feed that recovers on a retry is up", async (t) => {
  t.mock.method(console, "error", () => {});
  let calls = 0;
  const flaky = async () => reply(calls++ ? "message" : "close");
  assert.match(await checkFeeds(["wss://a/"], flaky, { waitMs: 1 }), /^up/);
});

test("the monitor reads the feed state it is given", () => {
  const now = new Date("2026-01-10T01:00:00Z");
  const last = (minutes) => ({ checkedAt: new Date(now.getTime() - minutes * 60_000).toISOString() });
  assert.deepEqual(feedResult("up 120", last(5), now), { state: "up", ms: 120, reason: null });
  assert.equal(feedResult("down", last(5), now).state, "down");
  assert.equal(feedResult("blocked", last(5), now).state, "blocked");
  // Without one, the last result stands for a while and is then no longer trusted.
  for (const text of [undefined, "", "up; rm -rf"]) {
    assert.equal(feedResult(text, last(10), now).state, "skipped");
    assert.equal(feedResult(text, last(31), now).state, "blocked");
    assert.equal(feedResult(text, undefined, now).state, "blocked");
  }
});
