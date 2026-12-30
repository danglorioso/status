"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { projects, type Project } from "../data/projects";
import { DATA_URL, STALE_MS, dateTime, duration, type Range, type StatusFile } from "../lib/status";
import ServiceRow from "./ServiceRow";

const REFRESH_MS = 150_000;

const LAMPS = {
    up: "Working",
    slow: "Slow",
    down: "Down",
    blocked: "Can't verify",
    pending: "Awaiting check",
    planned: "In development",
} as const;
export type Lamp = keyof typeof LAMPS;
export const lampLabel = (lamp: Lamp) => LAMPS[lamp];

const monitored = projects.filter((p) => !p.comingSoon && !p.disabled);
const ordered = [...monitored, ...projects.filter((p) => p.comingSoon && !p.disabled)];
/** Projects with several systems are listed together. */
const sections = ordered.reduce<Project[][]>((all, p) => {
    const last = all[all.length - 1];
    if (p.group && last?.[0].group === p.group) last.push(p);
    else all.push([p]);
    return all;
}, []);
const list = new Intl.ListFormat("en-US");
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

export default function MissionControl() {
    const [data, setData] = useState<StatusFile | null>(null);
    const [failed, setFailed] = useState(false);
    const [now, setNow] = useState<number | null>(null);
    const [range, setRange] = useState<Range>("24h");

    const load = useCallback(async () => {
        try {
            const res = await fetch(DATA_URL);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            setData(await res.json());
            setFailed(false);
        } catch {
            setFailed(true);
        }
        setNow(Date.now());
    }, []);

    // Refresh only while someone is looking, and right away when they come back.
    useEffect(() => {
        const refresh = () => document.visibilityState === "visible" && void load();
        refresh();
        const poll = setInterval(refresh, REFRESH_MS);
        const tick = setInterval(() => setNow(Date.now()), 30_000);
        document.addEventListener("visibilitychange", refresh);
        return () => {
            clearInterval(poll);
            clearInterval(tick);
            document.removeEventListener("visibilitychange", refresh);
        };
    }, [load]);

    const age = data?.generatedAt && now ? now - Date.parse(data.generatedAt) : null;
    const stale = age !== null && age > STALE_MS;

    const lampOf = (p: Project): Lamp => (p.comingSoon ? "planned" : (data?.monitors[p.key]?.state ?? "pending"));
    const inState = (...states: Lamp[]) => monitored.filter((p) => states.includes(lampOf(p)));
    const down = inState("down");
    const slow = inState("slow");
    const good = inState("up", "slow");
    const blocked = inState("blocked");

    let headline = "Contacting monitor";
    if (!data && failed) headline = "Status data is unavailable";
    else if (stale) headline = "Checks have stalled";
    else if (data) headline = good.length === monitored.length ? "All systems operational" : `${good.length} of ${monitored.length} systems operational`;

    const health = !data || stale ? "unknown" : down.length ? "down" : slow.length ? "slow" : "up";

    let summary = "";
    if (!data && failed) summary = "Current status can't be loaded right now. Please check back shortly.";
    else if (data && now) {
        const only = down.length === 1 ? data.monitors[down[0].key] : null;
        summary = [
            stale && age !== null ? `The last check ran ${duration(age)} ago, so what you see below may be out of date.` : "",
            only ? `${down[0].short}: down for ${duration(now - Date.parse(only.since))}.` : "",
            down.length > 1 ? `${list.format(down.map((p) => p.short))} are down.` : "",
            slow.length ? `Responding slowly: ${list.format(slow.map((p) => p.short))}.` : "",
            blocked.length ? `${count(blocked.length, "system")} can't be verified.` : "",
            failed ? "The latest refresh failed." : "",
        ].filter(Boolean).join(" ") || "Every project is responding normally.";
    }

    useEffect(() => {
        if (data) document.title = down.length ? `${down.length} down | System Status` : "Dan Glorioso's System Status";
    }, [data, down.length]);

    const incidents = useMemo(
        () => [...(data?.incidents ?? [])].sort((a, b) => Date.parse(b.start) - Date.parse(a.start)),
        [data],
    );

    const loading = !data && !failed;
    const row = (p: Project) => (
        <ServiceRow key={p.key} project={p} lamp={lampOf(p)} monitor={data?.monitors[p.key]} range={range} now={now} loading={loading} />
    );

    return (
        <main className="page">
            <header className="masthead">
                <a href="https://danglorioso.com">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/monogram.svg" alt="Dan Glorioso, main site" width={56} height={38} />
                </a>
                <div role="status">
                    <h1><span className="light" data-state={health} aria-hidden="true" />{headline}</h1>
                    <p>{loading ? <span className="skeleton" aria-hidden="true" /> : summary}</p>
                </div>
                {loading && <p className="checked" aria-hidden="true"><span className="skeleton" /></p>}
                {age !== null && !stale && (
                    <p className="checked">Checked {age < 60_000 ? "just now" : `${duration(age)} ago`}</p>
                )}
            </header>

            <section aria-labelledby="systems">
                <div className="section-head">
                    <h2 id="systems">Systems</h2>
                    <div className="ranges" role="group" aria-label="Uptime range">
                        {(["24h", "90d"] as const).map((r) => (
                            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
                                {r === "24h" ? "24 hours" : "90 days"}
                            </button>
                        ))}
                    </div>
                </div>
                <ul className={`services${stale ? " is-stale" : ""}`} aria-busy={loading}>
                    {sections.map(([first, ...rest]) => first.group ? (
                        <li key={first.group} className="group">
                            <h3><a href={first.url} target="_blank" rel="noopener noreferrer">{first.group}</a></h3>
                            <ul>{[first, ...rest].map(row)}</ul>
                        </li>
                    ) : row(first))}
                </ul>
                <ul className="legend">
                    <li data-key="good">Working</li>
                    <li data-key="warn">Slow or some failures</li>
                    <li data-key="down">Down</li>
                    <li data-key="blocked">Can&apos;t verify</li>
                    <li data-key="none">No checks</li>
                </ul>
            </section>

            <section aria-labelledby="outages">
                <div className="section-head">
                    <h2 id="outages">Outages</h2>
                </div>
                {incidents.length ? (
                    <ol className="outages">
                        {incidents.slice(0, 20).map((i) => (
                            <li key={i.id} data-open={!i.end}>
                                <strong>{projects.find((p) => p.key === i.key)?.short ?? i.key}</strong>
                                <span>{i.reason}</span>
                                <span>{dateTime(i.start)}</span>
                                <span>
                                    {i.end
                                        ? `Lasted ${duration(Date.parse(i.end) - Date.parse(i.start))}`
                                        : `Down for ${duration((now ?? Date.now()) - Date.parse(i.start))}`}
                                </span>
                            </li>
                        ))}
                    </ol>
                ) : (
                    <p className="empty">
                        {data?.startedAt
                            ? `No outages recorded since monitoring began on ${dateTime(data.startedAt)}.`
                            : "Outages will be listed here once monitoring has run."}
                    </p>
                )}
            </section>

            <footer>
                <nav aria-label="Links">
                    <a href="https://danglorioso.com">Main site</a>
                    <a href="https://danglorioso.com/linkedin">LinkedIn</a>
                </nav>
            </footer>
        </main>
    );
}
