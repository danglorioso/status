// Outage alerts, by email through Resend and by phone push through ntfy.
// Each channel is on when its secrets are set.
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

const email = (title, message) =>
  post(
    "Resend",
    "https://api.resend.com/emails",
    { from: ALERT_FROM, to: [ALERT_EMAIL], subject: title, text: `${message}\n\n${PAGE}` },
    { authorization: `Bearer ${RESEND_API_KEY}` },
  );

const push = (title, message, priority, tag) =>
  post("ntfy", "https://ntfy.sh", { topic: NTFY_TOPIC, title, message, priority, tags: [tag], click: PAGE });

/** Succeeds if any channel delivers, so one broken service neither hides an alert nor repeats it. */
async function send(title, message, priority, tag) {
  const channels = [];
  if (RESEND_API_KEY && ALERT_EMAIL && ALERT_FROM) channels.push(email(title, message));
  if (NTFY_TOPIC) channels.push(push(title, message, priority, tag));
  if (!channels.length) throw new Error("No alert channel is set up");

  const failures = (await Promise.allSettled(channels)).filter((r) => r.status === "rejected").map((r) => r.reason.message);
  if (failures.length === channels.length) throw new Error(failures.join(", "));
  for (const failure of failures) console.error(`::warning::${failure}`);
}

/** Marks each outage only after its alert is sent, so anything that fails is retried on the next run. */
export async function sendAlerts(state, nameOf) {
  const { opened, recovered } = pendingAlerts(state);

  if (opened.length) {
    const title = opened.length === 1 ? `${nameOf(opened[0].key)} is down` : `${opened.length} systems are down`;
    await send(title, opened.map((i) => `${nameOf(i.key)}: ${i.reason}`).join("\n"), 5, "rotating_light");
    for (const i of opened) i.alerted = true;
  }

  if (recovered.length) {
    const title = recovered.length === 1 ? `${nameOf(recovered[0].key)} is back up` : `${recovered.length} systems are back up`;
    const lines = recovered.map((i) => `${nameOf(i.key)} was down for ${duration(i.start, i.end)}`);
    await send(title, lines.join("\n"), 3, "white_check_mark");
    for (const i of recovered) i.recoveryAlerted = true;
  }
}

export const sendTestAlert = () => send("Test alert", "Outage alerts are working. Nothing is down.", 3, "satellite");
