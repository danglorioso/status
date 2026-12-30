import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { confirmedProbe, probe } from "./probe.mjs";
import { applyResults, duration, emptyState, isDue, pendingAlerts } from "./state.mjs";

const at = (minutes) => new Date(Date.parse("2026-01-10T00:00:00Z") + minutes * 60_000);
const run = (state, minutes, result) => applyResults(state, [{ key: "a", ...result }], at(minutes));

test("an outage opens once, stays open, and closes on recovery", () => {
  let s = run(emptyState(), 0, { state: "up", ms: 100 });
  s = run(s, 5, { state: "down", reason: "HTTP 500" });
  s = run(s, 10, { state: "down", reason: "HTTP 500" });
  assert.equal(s.incidents.length, 1);
  assert.equal(pendingAlerts(s).opened.length, 1);
  assert.equal(s.incidents[0].lastUp, at(0).toISOString());
  s.incidents[0].alerted = true;
  assert.equal(pendingAlerts(s).opened.length, 0);
  s = run(s, 15, { state: "up", ms: 90 });
  assert.equal(s.incidents[0].end, at(15).toISOString());
  assert.equal(pendingAlerts(s).recovered.length, 1);
  assert.deepEqual([s.monitors.a.days["2026-01-10"].up, s.monitors.a.days["2026-01-10"].down], [2, 2]);
});

test("a blocked check neither opens nor closes an outage", () => {
  let s = run(emptyState(), 0, { state: "blocked" });
  assert.equal(s.incidents.length, 0);
  s = run(s, 5, { state: "down", reason: "x" });
  s = run(s, 10, { state: "blocked" });
  assert.equal(s.incidents[0].end, null);
});

test("history is pruned to 24 hours of samples and 90 days of totals", () => {
  let s = run(emptyState(), 0, { state: "up", ms: 1 });
  s = run(s, 90 * 1440, { state: "up", ms: 1 });
  assert.equal(s.monitors.a.recent.length, 1);
  assert.deepEqual(Object.keys(s.monitors.a.days), ["2026-04-10"]);
});

test("private detail never reaches the published history", () => {
  const s = run(emptyState(), 0, { state: "down", reason: "x", detail: "KBOS169" });
  assert.doesNotMatch(JSON.stringify(s), /KBOS169/);
});

test("removing a project ends its outage", () => {
  const s = applyResults(run(emptyState(), 0, { state: "down", reason: "x" }), [], at(5));
  assert.equal(s.incidents[0].end, at(5).toISOString());
});

test("a check with its own pace runs once per period", () => {
  const { a } = run(emptyState(), 29, { state: "up", ms: 1 }).monitors;
  assert.equal(isDue(undefined, a, at(29)), true);
  assert.equal(isDue(30, undefined, at(29)), true);
  assert.equal(isDue(30, a, at(29.5)), false);
  assert.equal(isDue(30, a, at(31)), true);
});

test("a skipped check changes nothing and keeps an outage open", () => {
  const before = run(emptyState(), 0, { state: "down", reason: "x" });
  const after = run(before, 5, { state: "skipped" });
  assert.deepEqual(after.monitors, before.monitors);
  assert.deepEqual(after.incidents, before.incidents);
  assert.deepEqual(run(emptyState(), 0, { state: "skipped" }).monitors, {});
});

test("durations", () => {
  assert.equal(duration(at(0), at(23)), "23 min");
  assert.equal(duration(at(0), at(125)), "2 hr 5 min");
  assert.equal(duration(at(0), at(1500)), "1 d 1 hr");
});

test("probe outcomes against a real server", async (t) => {
  let flaky = 0;
  const server = createServer((req, res) => {
    if (req.url === "/ok") return res.end("Hello Logbook");
    if (req.url.startsWith("/icon?check=")) return res.writeHead(200, { "content-type": "image/png" }).end();
    if (req.url === "/challenge") return res.writeHead(403, { "cf-mitigated": "challenge" }).end();
    if (req.url === "/flaky") return res.writeHead(flaky++ ? 200 : 500).end();
    res.writeHead(500).end();
  });
  await new Promise((r) => server.listen(0, r));
  t.after(() => server.close());
  const base = `http://localhost:${server.address().port}`;

  assert.equal((await probe({ url: `${base}/ok`, expect: "logbook" })).state, "up");
  assert.match((await probe({ url: `${base}/ok`, expect: "missing" })).reason, /expected text/);
  assert.equal((await probe({ url: `${base}/broken` })).reason, "HTTP 500");
  assert.equal((await probe({ url: `${base}/challenge` })).state, "blocked");
  assert.equal((await probe({ url: `${base}/challenge`, asset: "/icon", expect: "x" })).state, "up");
  assert.equal((await probe({ url: `${base}/challenge`, asset: "/broken" })).state, "down");
  assert.equal((await probe({ url: `${base}/challenge`, asset: "/ok" })).state, "down");
  assert.equal((await probe({ url: "http://localhost:1" })).state, "down");
  const ws = base.replace("http", "ws");
  assert.equal((await probe({ feeds: [`${ws}/challenge`, `${ws}/challenge`] })).state, "blocked");
  // One failure outranks an unverifiable sibling, and the reason names neither.
  assert.deepEqual(await probe({ feeds: [`${ws}/challenge`, `${ws}/broken`] }), {
    state: "down", ms: null, reason: "One or more receivers are down", detail: "LOCALHOST (HTTP 500)",
  });
  assert.equal((await confirmedProbe({ url: `${base}/flaky` }, { waitMs: 1 })).state, "up");
  assert.equal((await confirmedProbe({ url: `${base}/broken` }, { waitMs: 1 })).state, "down");
});
