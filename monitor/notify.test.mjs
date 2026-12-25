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
  key, start: "2026-01-10T00:00:00Z", end: null, reason: "HTTP 500", alerted: false, recoveryAlerted: false,
});
const name = (key) => key.toUpperCase();

test("one push when a system goes down, one when it recovers, no repeats", async () => {
  const state = { incidents: [incident("a")] };
  await sendAlerts(state, name);
  await sendAlerts(state, name);
  state.incidents[0].end = "2026-01-10T00:10:00Z";
  await sendAlerts(state, name);
  await sendAlerts(state, name);
  assert.deepEqual(sent.map((s) => s.title), ["A is down", "A is back up"]);
  assert.equal(sent[1].message, "A was down for 10 min");
  assert.deepEqual(emails.map((e) => e.subject), ["A is down", "A is back up"]);
  assert.deepEqual(emails[0].to, ["me@example.com"]);
});

test("simultaneous outages share one push", async () => {
  await sendAlerts({ incidents: [incident("a"), incident("b")] }, name);
  assert.deepEqual(sent.map((s) => s.title), ["2 systems are down"]);
});

test("one broken channel does not stop or repeat the other", async () => {
  const state = { incidents: [incident("a")] };
  emailOnline = false;
  await sendAlerts(state, name);
  await sendAlerts(state, name);
  assert.equal(sent.length, 1);
});

test("an alert that no channel delivers is retried", async () => {
  const state = { incidents: [incident("a")] };
  online = emailOnline = false;
  await assert.rejects(sendAlerts(state, name));
  online = true;
  await sendAlerts(state, name);
  assert.equal(sent.length, 1);
});
