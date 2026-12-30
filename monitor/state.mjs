// Pure functions that fold check results into the published history file.
// No I/O here, so everything in this file is covered by state.test.mjs.

const DAY_MS = 86_400_000;
const RECENT_MS = DAY_MS;
const KEEP_DAYS = 90;

/** States: "up" | "slow" | "down" | "blocked" (a bot challenge hid the real answer). */
export const emptyState = () => ({ version: 1, startedAt: null, generatedAt: null, monitors: {}, incidents: [] });

/** True when the last check falls in an earlier period of `every` minutes, so each period gets one. */
export const isDue = (every, monitor, now = new Date()) => {
  if (!every || !monitor) return true;
  const period = (time) => Math.floor(time / (every * 60_000));
  return period(now.getTime()) !== period(Date.parse(monitor.checkedAt));
};

/** A result with state "skipped" leaves its project's history as it was. */
export function applyResults(previous, results, now = new Date()) {
  const iso = now.toISOString();
  const today = iso.slice(0, 10);
  const oldestDay = new Date(now.getTime() - (KEEP_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
  const incidents = previous.incidents.map((i) => ({ ...i }));
  const monitors = {};

  for (const { key, state, ms = null, reason = null, at = iso } of results) {
    const before = previous.monitors[key];
    if (state === "skipped") {
      if (before) monitors[key] = before;
      continue;
    }
    const days = Object.fromEntries(
      Object.entries(before?.days ?? {}).filter(([day]) => day >= oldestDay).map(([day, d]) => [day, { ...d }]),
    );
    const day = (days[today] ??= { up: 0, slow: 0, down: 0, blocked: 0, msTotal: 0, msCount: 0 });
    day[state] += 1;
    if (ms !== null && (state === "up" || state === "slow")) {
      day.msTotal += ms;
      day.msCount += 1;
    }

    const cutoff = (now.getTime() - RECENT_MS) / 1000;
    const recent = (before?.recent ?? []).filter(([t]) => t >= cutoff);
    recent.push([Math.round(now.getTime() / 1000), ms, state]);

    monitors[key] = {
      state,
      since: before?.state === state ? before.since : at,
      checkedAt: iso,
      ms,
      reason,
      recent,
      days,
    };

    const open = incidents.find((i) => i.key === key && !i.end);
    if (state === "down" && !open) {
      // Checks are minutes apart, so the last good one bounds when the outage really began.
      const lastUp = before?.state === "up" || before?.state === "slow" ? before.checkedAt : null;
      incidents.push({ id: `${key}-${Date.parse(at)}`, key, lastUp, start: at, end: null, reason, alerted: false, recoveryAlerted: false });
    } else if ((state === "up" || state === "slow") && open) {
      open.end = iso;
    }
    // "blocked" says nothing about the site, so it neither opens nor closes an incident.
  }

  // A project removed from the config can never report recovery, so end its outage here.
  for (const i of incidents) if (!i.end && !monitors[i.key]) i.end = iso;

  return {
    version: 1,
    startedAt: previous.startedAt ?? iso,
    generatedAt: iso,
    monitors,
    incidents: incidents.filter((i) => !i.end || now.getTime() - Date.parse(i.end) < KEEP_DAYS * DAY_MS),
  };
}

/** Outages that still need an alert or a daily reminder, and recoveries that still need a notice. */
export function pendingAlerts(state, now = new Date()) {
  const opened = state.incidents.filter((i) => !i.alerted && !i.end);
  const recovered = state.incidents.filter((i) => i.alerted && i.end && !i.recoveryAlerted);
  const ongoing = state.incidents.filter(
    (i) => i.alerted && !i.end && now.getTime() - Date.parse(i.remindedAt ?? i.start) >= DAY_MS,
  );
  return { opened, ongoing, recovered };
}

export function duration(startIso, endIso) {
  const minutes = Math.max(1, Math.round((Date.parse(endIso) - Date.parse(startIso)) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${hours} hr ${minutes % 60} min` : `${hours} hr`;
  return hours % 24 ? `${Math.floor(hours / 24)} d ${hours % 24} hr` : `${hours / 24} d`;
}
