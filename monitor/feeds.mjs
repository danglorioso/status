const PATIENCE_MS = 30 * 60_000;

/** Reads the feed state that the trigger passes in: "up <ms>", "down" or "blocked". */
export function feedResult(text, last, now = new Date()) {
  const [, state, ms] = /^(up|down|blocked)(?: (\d{1,6}))?$/.exec(text ?? "") ?? [];
  if (state === "up") return { state, ms: ms ? Number(ms) : null, reason: null };
  if (state === "down") return { state, ms: null, reason: "One or more receivers are down" };
  if (state === "blocked") return { state, ms: null, reason: "Automated checks are blocked" };
  // Runs started by GitHub's own schedule carry no feed state. Allow a few before doubting the last one.
  if (last && now.getTime() - Date.parse(last.checkedAt) < PATIENCE_MS) return { state: "skipped" };
  return { state: "blocked", ms: null, reason: "No recent check" };
}
