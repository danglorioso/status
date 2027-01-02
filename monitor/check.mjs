// Usage: node monitor/check.mjs <status.json>
// Checks every project, updates the history file in place, then sends any alerts.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { projects } from "../src/app/data/projects.ts";
import { feedResult } from "./feeds.mjs";
import { sendAlerts, sendTestAlert } from "./notify.mjs";
import { confirmedProbe, hasNetwork } from "./probe.mjs";
import { applyResults, emptyState, isDue } from "./state.mjs";

const file = process.argv[2];
if (!file) throw new Error("Pass the path of the history file");

const monitored = projects.filter((p) => !p.comingSoon && !p.disabled);
const find = (key) => {
  const project = projects.find((p) => p.key === key);
  return { name: project?.short ?? key, url: project?.url };
};

const previous = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : emptyState();

async function check(project) {
  const { key, url } = project;
  const last = previous.monitors[key];
  if (project.check?.feeds) return { key, ...feedResult(process.env.FEEDS, last) };
  const due = isDue(project.check?.every, last);
  if (!due && last.state !== "down") return { key, state: "skipped" };
  const result = await confirmedProbe({ url, ...project.check });
  // Between its usual checks, a project that is down is only watched for recovery.
  // Recording every failure would count the outage several times over.
  return !due && result.state !== "up" && result.state !== "slow" ? { key, state: "skipped" } : { key, ...result };
}

const results = await Promise.all(monitored.map(check));
for (const r of results) console.log(`${r.state.padEnd(8)}${String(r.ms ?? "").padStart(6)} ms  ${r.key}  ${r.reason ?? ""}`);

if (results.some((r) => r.state === "down") && !(await hasNetwork())) {
  throw new Error("The checker has no network access, so nothing was recorded");
}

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
