import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

Object.assign(process.env, {
  NTFY_TOPIC: "topic", RESEND_API_KEY: "key", ALERT_EMAIL: "me@example.com", ALERT_FROM: "status@example.com",
});
const { sendAlerts } = await import("./notify.mjs");

let sent;
let emails;
let online;
let emailOnline;
beforeEach(() => {
  sent = [];
  emails = [];
  online = emailOnline = true;
  globalThis.fetch = async (url, { body, headers }) => {
    if (url === "https://api.resend.com/emails") {
      if (!emailOnline) return new Response("no", { status: 403 });
      assert.equal(headers.authorization, "Bearer key");
      emails.push(JSON.parse(body));
      return Response.json({});
    }
    assert.equal(url, "https://ntfy.sh");
    if (!online) return new Response("no", { status: 500 });
    sent.push(JSON.parse(body));
    return Response.json({});
  };
});

const incident = (key) => ({
  id: `${key}-1`, key, start: "2026-01-10T00:00:00Z", end: null, reason: "HTTP 500", alerted: false, recoveryAlerted: false,
});
const soon = "2026-01-10T00:10:00Z";
const name = (key) => ({ name: key.toUpperCase(), url: `https://${key}.example.com` });

test("one push when a system goes down, one when it recovers, no repeats", async () => {
  const state = { incidents: [incident("a")] };
  await sendAlerts(state, name, soon);
  await sendAlerts(state, name, soon);
  state.incidents[0].end = "2026-01-10T00:10:00Z";
  await sendAlerts(state, name, soon);
  await sendAlerts(state, name, soon);
  assert.deepEqual(sent.map((s) => s.title), ["Down: A", "Back up: A"]);
  assert.equal(sent[1].message, [
    "Back up: A", "New status: Working", "Was down for: 10 min", "Went down: Fri, Jan 9, 7:00:00 PM EST",
    "Recovered: Fri, Jan 9, 7:10:00 PM EST", "Problem was: HTTP 500", "Site: https://a.example.com", "Reference: a-1",
  ].join("\n"));
  assert.deepEqual(emails.map((e) => e.subject), ["[Alert] Down: A", "[Alert] Back up: A"]);
  assert.deepEqual(emails[0].to, ["me@example.com"]);
});

test("an outage that lasts is mentioned again once a day", async () => {
  const state = { incidents: [{ ...incident("a"), alerted: true }] };
  for (const now of ["2026-01-10T23:55:00Z", "2026-01-11T00:00:00Z", "2026-01-11T00:05:00Z", "2026-01-12T00:00:00Z"]) {
    await sendAlerts(state, name, now);
  }
  assert.deepEqual(emails.map((e) => e.subject), ["[Alert] Still down: A", "[Alert] Still down: A"]);
  assert.match(emails[1].text, /Down for: 2 d/);
});

test("simultaneous outages share one push", async () => {
  await sendAlerts({ incidents: [incident("a"), incident("b")] }, name);
  assert.deepEqual(sent.map((s) => s.title), ["2 systems are down"]);
});

test("one broken channel does not stop or repeat the other", async () => {
  const state = { incidents: [incident("a")] };
  emailOnline = false;
  await sendAlerts(state, name, soon);
  await sendAlerts(state, name, soon);
  assert.equal(sent.length, 1);
});

test("an alert that no channel delivers is retried", async () => {
  const state = { incidents: [incident("a")] };
  online = emailOnline = false;
  await assert.rejects(sendAlerts(state, name, soon));
  online = true;
  await sendAlerts(state, name, soon);
  assert.equal(sent.length, 1);
});

test("an outage alert says what, why, since when and for how long", async () => {
  const state = { incidents: [{ ...incident("a"), lastUp: "2026-01-09T23:55:00Z", reason: "<b>bad</b>" }] };
  await sendAlerts(state, (key) => ({ ...name(key), detail: "KBOS169 (HTTP 530)" }), "2026-01-10T00:02:00Z");
  assert.equal(emails[0].text, [
    "Down: A", "New status: Down", "Problem: <b>bad</b>", "Affected: KBOS169 (HTTP 530)",
    "Down since: Fri, Jan 9, 7:00:00 PM EST", "Down for: 2 min",
    "Last working check: Fri, Jan 9, 6:55:00 PM EST", "Site: https://a.example.com", "Reference: a-1",
    "", "Status page: https://status.danglorioso.com",
  ].join("\n"));
  assert.match(emails[0].html, /&lt;b&gt;bad/);
  assert.match(emails[0].html, /href="https:\/\/a\.example\.com"/);
});
