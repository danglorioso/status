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
    good: number;
    down: number;
    blocked: number;
    ms: number | null;
}

const DAY_MS = 86_400_000;
const SLOTS = 48;

const dayLabel = (day: string) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export const clock = (ms: number) =>
    new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export function buckets(monitor: Monitor | undefined, range: Range, now: number): Bucket[] {
    if (range === "90d") {
        return Array.from({ length: 90 }, (_, i) => {
            const day = new Date(now - (89 - i) * DAY_MS).toISOString().slice(0, 10);
            const d = monitor?.days[day];
            return {
                label: dayLabel(day),
                good: d ? d.up + d.slow : 0,
                down: d?.down ?? 0,
                blocked: d?.blocked ?? 0,
                ms: d?.msCount ? Math.round(d.msTotal / d.msCount) : null,
            };
        });
    }

    const size = DAY_MS / SLOTS;
    const end = Math.ceil(now / size) * size;
    const slots = Array.from({ length: SLOTS }, (_, i) => {
        const from = end - (SLOTS - i) * size;
        return { label: `${clock(from)} to ${clock(from + size)}`, good: 0, down: 0, blocked: 0, total: 0, timed: 0 };
    });
    for (const [t, ms, state] of monitor?.recent ?? []) {
        const slot = slots[Math.floor((t * 1000 - (end - DAY_MS)) / size)];
        if (!slot) continue;
        slot[state === "down" || state === "blocked" ? state : "good"] += 1;
        if (ms !== null && state !== "down") {
            slot.total += ms;
            slot.timed += 1;
        }
    }
    return slots.map(({ total, timed, ...slot }) => ({ ...slot, ms: timed ? Math.round(total / timed) : null }));
}

/** Joins neighbouring buckets so a long range fits a small card. */
export function condense(list: Bucket[], size: number): Bucket[] {
    return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => {
        const group = list.slice(i * size, (i + 1) * size);
        const sum = (pick: (b: Bucket) => number) => group.reduce((n, b) => n + pick(b), 0);
        const timed = group.filter((b) => b.ms !== null);
        return {
            label: `${group[0].label} to ${group[group.length - 1].label}`,
            good: sum((b) => b.good),
            down: sum((b) => b.down),
            blocked: sum((b) => b.blocked),
            ms: timed.length ? Math.round(sum((b) => b.ms ?? 0) / timed.length) : null,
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

export const DAY_S = 86_400;
/** A longer silence than this is drawn as a gap, not a line. */
const GAP_S = 3_600;

export interface Point {
    t: number;
    ms: number;
}

export const timed = (monitor?: Monitor): Point[] =>
    (monitor?.recent ?? []).flatMap(([t, ms, state]) => (ms !== null && state !== "down" ? [{ t, ms }] : []));

export function axisTop(max: number): number {
    const step = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
    return [1, 2, 5, 10].map((n) => n * step).find((n) => n >= max) ?? max;
}

/** SVG path for the last 24 hours. Values above `top` are held at the edge. */
export function linePath(points: Point[], now: number, top: number, w: number, h: number): string {
    const start = now / 1000 - DAY_S;
    return points
        .map((p, i) => {
            const x = Math.max(0, ((p.t - start) / DAY_S) * w).toFixed(1);
            const y = (h - Math.min(1, p.ms / top) * h).toFixed(1);
            // The zero-length "h0" makes a point with no neighbours show as a dot.
            return i && p.t - points[i - 1].t < GAP_S ? `L${x} ${y}` : `M${x} ${y}h0`;
        })
        .join("");
}
