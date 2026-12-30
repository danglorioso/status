// Outage alerts, by email through Resend and by phone push through ntfy.
// Each channel is on when its secrets are set.
import { html, plainText } from "./email.mjs";
import { duration, pendingAlerts } from "./state.mjs";

const { NTFY_TOPIC, RESEND_API_KEY, ALERT_EMAIL, ALERT_FROM } = process.env;
const PAGE = "https://status.danglorioso.com";

async function post(service, url, body, headers = {}) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  // The run log is public, so report only the code and never the reply.
  if (!res.ok) throw new Error(`${service} answered HTTP ${res.status}`);
}

const email = ({ title, tone, sections }) =>
  post(
    "Resend",
    "https://api.resend.com/emails",
    {
      from: ALERT_FROM,
      to: [ALERT_EMAIL],
      subject: `[Alert] ${title}`,
      text: `${plainText(sections)}\n\nStatus page: ${PAGE}`,
      html: html({ title, tone, sections, page: PAGE }),
    },
    { authorization: `Bearer ${RESEND_API_KEY}` },
  );

const PUSH_STYLE = { down: [5, "rotating_light"], up: [3, "white_check_mark"], test: [3, "satellite"] };

const push = ({ title, tone, sections }) => {
  const [priority, tag] = PUSH_STYLE[tone];
  return post("ntfy", "https://ntfy.sh", {
    topic: NTFY_TOPIC, title, message: plainText(sections), priority, tags: [tag], click: PAGE,
  });
};

/** Succeeds if any channel delivers, so one broken service neither hides an alert nor repeats it. */
async function send(alert) {
  const channels = [];
  if (RESEND_API_KEY && ALERT_EMAIL && ALERT_FROM) channels.push(email(alert));
  if (NTFY_TOPIC) channels.push(push(alert));
  if (!channels.length) throw new Error("No alert channel is set up");

  const failures = (await Promise.allSettled(channels)).filter((r) => r.status === "rejected").map((r) => r.reason.message);
  if (failures.length === channels.length) throw new Error(failures.join(", "));
  for (const failure of failures) console.error(`::warning::${failure}`);
}

const time = (iso) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric",
    hour: "numeric", minute: "2-digit", second: "2-digit", timeZoneName: "short",
  });

const section = (heading, rows) => ({ heading, rows: rows.filter(([, value]) => value) });

const outage = (i, project, now) =>
  section(`Down: ${project.name}`, [
    ["New status", "Down"],
    ["Problem", i.reason],
    ["Affected", project.detail],
    ["Down since", time(i.start)],
    ["Down for", duration(i.start, now)],
    ["Last working check", i.lastUp && time(i.lastUp)],
    ["Site", project.url],
    ["Reference", i.id],
  ]);

const recovery = (i, project) =>
  section(`Back up: ${project.name}`, [
    ["New status", "Working"],
    ["Was down for", duration(i.start, i.end)],
    ["Went down", time(i.start)],
    ["Recovered", time(i.end)],
    ["Problem was", i.reason],
    ["Site", project.url],
    ["Reference", i.id],
  ]);

/**
 * Marks each outage only after its alert is sent, so anything that fails is retried on the next run.
 * `find` returns the { name, url, detail } of a project key. `detail` is private to the alert.
 */
export async function sendAlerts(state, find, now = new Date().toISOString()) {
  const { opened, ongoing, recovered } = pendingAlerts(state, new Date(now));

  if (opened.length) {
    const title = opened.length === 1 ? `Down: ${find(opened[0].key).name}` : `${opened.length} systems are down`;
    await send({ title, tone: "down", sections: opened.map((i) => outage(i, find(i.key), now)) });
    for (const i of opened) i.alerted = true;
  }

  if (ongoing.length) {
    const title = ongoing.length === 1 ? `Still down: ${find(ongoing[0].key).name}` : `${ongoing.length} systems are still down`;
    await send({ title, tone: "down", sections: ongoing.map((i) => outage(i, find(i.key), now)) });
    for (const i of ongoing) i.remindedAt = now;
  }

  if (recovered.length) {
    const title = recovered.length === 1 ? `Back up: ${find(recovered[0].key).name}` : `${recovered.length} systems are back up`;
    await send({ title, tone: "up", sections: recovered.map((i) => recovery(i, find(i.key))) });
    for (const i of recovered) i.recoveryAlerted = true;
  }
}

/** Sends a made-up outage in the real layout, clearly labelled as a sample. Nothing is recorded. */
export function sendTestAlert(now = new Date()) {
  const ago = (minutes) => new Date(now.getTime() - minutes * 60_000).toISOString();
  const sample = { id: "sample", reason: "Sample only: HTTP 503", start: ago(12), lastUp: ago(17) };
  const project = { name: "Sample Project", url: PAGE, detail: "Sample only: nothing is really down" };
  return send({
    title: "Sample outage, nothing is down",
    tone: "down",
    sections: [outage(sample, project, now.toISOString())],
  });
}
