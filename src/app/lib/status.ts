export type CheckState = "up" | "slow" | "down" | "blocked";

export interface DayTotals {
    up: number;
    slow: number;
    down: number;
    blocked: number;
    msTotal: number;
    msCount: number;
}

/** [unix seconds, response time in ms, state] */
export type Sample = [number, number | null, CheckState];

export interface Monitor {
    state: CheckState;
    since: string;
    checkedAt: string;
    ms: number | null;
    reason: string | null;
    recent: Sample[];
    days: Record<string, DayTotals>;
}

export interface Incident {
    id: string;
    key: string;
    start: string;
    end: string | null;
    reason: string | null;
}

export interface StatusFile {
    startedAt: string | null;
    generatedAt: string | null;
    monitors: Record<string, Monitor>;
    incidents: Incident[];
}

/** Written by the Monitor workflow and served by GitHub, so reading it never touches Vercel. */
export const DATA_URL =
    process.env.NEXT_PUBLIC_STATUS_URL ??
    "https://raw.githubusercontent.com/danglorioso/status/status-data/status.json";

/** GitHub's scheduler can run late. Past this age the page stops vouching for the data. */
export const STALE_MS = 60 * 60_000;

export type Range = "24h" | "90d";

export interface Bucket {
    label: string;
    /** Checks that passed, including slow ones. */
    good: number;
    slow: number;
    down: number;
    blocked: number;
    msTotal: number;
    msCount: number;
}

const DAY_MS = 86_400_000;
const SLOTS = 48;

const dayLabel = (day: string) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

const clock = (ms: number) =>
    new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export function buckets(monitor: Monitor | undefined, range: Range, now: number): Bucket[] {
    if (range === "90d") {
        return Array.from({ length: 90 }, (_, i) => {
            const day = new Date(now - (89 - i) * DAY_MS).toISOString().slice(0, 10);
            const d = monitor?.days[day];
            return {
                label: dayLabel(day),
                good: d ? d.up + d.slow : 0,
                slow: d?.slow ?? 0,
                down: d?.down ?? 0,
                blocked: d?.blocked ?? 0,
                msTotal: d?.msTotal ?? 0,
                msCount: d?.msCount ?? 0,
            };
        });
    }

    const size = DAY_MS / SLOTS;
    // A period that has just begun has no check yet. Leave it out until it does, since a blank
    // looks like a fault. Any older period without checks still shows as blank.
    const current = Math.floor(now / size) * size;
    const checked = monitor?.recent.some(([t]) => t * 1000 >= current);
    const end = checked ? current + size : current;
    const slots = Array.from({ length: SLOTS }, (_, i) => {
        const from = end - (SLOTS - i) * size;
        return { label: `${clock(from)} to ${clock(from + size)}`, good: 0, slow: 0, down: 0, blocked: 0, msTotal: 0, msCount: 0 };
    });
    for (const [t, ms, state] of monitor?.recent ?? []) {
        const slot = slots[Math.floor((t * 1000 - (end - DAY_MS)) / size)];
        if (!slot) continue;
        slot[state === "down" || state === "blocked" ? state : "good"] += 1;
        if (state === "slow") slot.slow += 1;
        if (ms !== null && state !== "down") {
            slot.msTotal += ms;
            slot.msCount += 1;
        }
    }
    return slots;
}

/** Joins neighbouring buckets so a long range fits one row. */
export function condense(list: Bucket[], size: number): Bucket[] {
    return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => {
        const group = list.slice(i * size, (i + 1) * size);
        const sum = (pick: (b: Bucket) => number) => group.reduce((n, b) => n + pick(b), 0);
        return {
            label: `${group[0].label.split(" to ")[0]} to ${group[group.length - 1].label.split(" to ").pop()}`,
            good: sum((b) => b.good),
            slow: sum((b) => b.slow),
            down: sum((b) => b.down),
            blocked: sum((b) => b.blocked),
            msTotal: sum((b) => b.msTotal),
            msCount: sum((b) => b.msCount),
        };
    });
}

/** Share of conclusive checks that passed. Null when nothing conclusive was recorded. */
export function uptime(list: Bucket[]): string | null {
    const good = list.reduce((n, b) => n + b.good, 0);
    const total = good + list.reduce((n, b) => n + b.down, 0);
    if (!total) return null;
    if (good === total) return "100%";
    // Round down, so an outage never displays as 100%.
    return `${(Math.floor((good / total) * 10_000) / 100).toFixed(2)}%`;
}

export function duration(ms: number): string {
    const minutes = Math.max(1, Math.round(ms / 60_000));
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return minutes % 60 ? `${hours} hr ${minutes % 60} min` : `${hours} hr`;
    const days = Math.floor(hours / 24);
    return hours % 24 ? `${days} d ${hours % 24} hr` : `${days} d`;
}

export const dateTime = (iso: string) =>
    new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
