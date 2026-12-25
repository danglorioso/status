// Usage: node monitor/check.mjs <status.json>
// Checks every project, updates the history file in place, then sends any alerts.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { projects } from "../src/app/data/projects.ts";
import { sendAlerts, sendTestAlert } from "./notify.mjs";
import { confirmedProbe, hasNetwork } from "./probe.mjs";
import { applyResults, emptyState } from "./state.mjs";

const file = process.argv[2];
if (!file) throw new Error("Pass the path of the history file");

const monitored = projects.filter((p) => !p.comingSoon);
const find = (key) => {
  const project = projects.find((p) => p.key === key);
  return { name: project?.short ?? key, url: project?.url, detail: results.find((r) => r.key === key)?.detail };
};

const results = await Promise.all(
  monitored.map(async (p) => ({ key: p.key, ...(await confirmedProbe({ url: p.url, ...p.check })) })),
);
for (const r of results) console.log(`${r.state.padEnd(8)}${String(r.ms ?? "").padStart(6)} ms  ${r.key}  ${r.reason ?? ""}`);

if (results.some((r) => r.state === "down") && !(await hasNetwork())) {
  throw new Error("The checker has no network access, so nothing was recorded");
}

const previous = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : emptyState();
const state = applyResults(previous, results);
const save = () => writeFileSync(file, JSON.stringify(state));

save();
try {
  await sendAlerts(state, find);
  if (process.env.TEST_ALERT === "true") await sendTestAlert();
} catch (error) {
  // Keep the measurements. Unsent alerts stay pending and go out next run. The workflow
  // fails itself once the history is saved, which makes GitHub email the owner.
  console.error(`::error::Alert failed: ${error.message}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, "alert_failed=true\n");
}
save();
