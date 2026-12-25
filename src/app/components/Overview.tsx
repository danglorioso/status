"use client";

import { useMemo, useState } from "react";
import type { Project } from "../data/projects";
import { DAY_S, axisTop, clock, linePath, timed, type StatusFile } from "../lib/status";

const W = 1000;
const H = 200;

interface OverviewProps {
    projects: Project[];
    data: StatusFile | null;
    now: number | null;
    focus: string | null;
    onFocus: (key: string | null) => void;
}

/** Every system's response time on one scale. Individual values are also in each system's panel. */
export default function Overview({ projects, data, now, focus, onFocus }: OverviewProps) {
    const [cursor, setCursor] = useState<{ key: string; t: number; ms: number } | null>(null);

    const { series, top, clipped } = useMemo(() => {
        const series = projects.map((p) => ({
            key: p.key,
            name: p.short,
            down: data?.monitors[p.key]?.state === "down",
            points: timed(data?.monitors[p.key]),
        }));
        const all = series.flatMap((s) => s.points.map((p) => p.ms)).sort((a, b) => a - b);
        // Scale to the 99th percentile so a single slow reply can't flatten every other line.
        const top = axisTop(all[Math.floor(all.length * 0.99)] ?? 500);
        return { series, top, clipped: (all[all.length - 1] ?? 0) > top };
    }, [projects, data]);

    const paths = useMemo(
        () => (now ? series.map((s) => ({ ...s, d: linePath(s.points, now, top, W, H) })) : []),
        [series, now, top],
    );

    const start = (now ?? 0) / 1000 - DAY_S;
    const x = (t: number) => Math.min(W, Math.max(0, ((t - start) / DAY_S) * W));
    const y = (ms: number) => H - Math.min(1, ms / top) * H;
    const outages = (data?.incidents ?? []).filter((i) => !i.end || Date.parse(i.end) / 1000 > start);
    const lit = paths.find((s) => s.key === focus);
    const last = lit?.points[lit.points.length - 1];
    const reading = cursor && cursor.key === focus ? cursor : last;

    return (
        <section aria-labelledby="response" className="overview">
            <div className="section-head">
                <h2 id="response">Response time</h2>
                <p className="readout">
                    {lit && (
                        <>
                            <strong>{lit.name}</strong>{" "}
                            {reading ? `${reading.ms.toLocaleString("en-US")} ms at ${clock(reading.t * 1000)}` : "has no response times"}
                        </>
                    )}
                </p>
            </div>
            <div className="scope">
                <span className="tick" style={{ top: 0 }}>{top.toLocaleString("en-US")}{clipped && "+"} ms</span>
                <span className="tick" style={{ top: "50%" }}>{(top / 2).toLocaleString("en-US")} ms</span>
                <span className="tick" style={{ top: "100%" }}>0</span>
                <svg
                    viewBox={`0 0 ${W} ${H}`}
                    preserveAspectRatio="none"
                    role="img"
                    aria-label="Response time of every system over the last 24 hours. Open a system below for its own chart and figures."
                    onPointerMove={(e) => {
                        const box = e.currentTarget.getBoundingClientRect();
                        const t = start + ((e.clientX - box.left) / box.width) * DAY_S;
                        const py = ((e.clientY - box.top) / box.height) * H;
                        let best: { key: string; t: number; ms: number } | null = null;
                        let gap = Infinity;
                        for (const s of series) {
                            const p = s.points.reduce<{ t: number; ms: number } | null>(
                                (a, b) => (!a || Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a), null);
                            if (!p || Math.abs(p.t - t) > 1_800) continue;
                            const d = Math.abs(y(p.ms) - py);
                            if (d < gap) [gap, best] = [d, { key: s.key, ...p }];
                        }
                        setCursor(best);
                        onFocus(best?.key ?? null);
                    }}
                    onPointerLeave={() => {
                        setCursor(null);
                        onFocus(null);
                    }}
                >
                    <path className="grid" d={`M0 0H${W}M0 ${H / 2}H${W}M0 ${H}H${W}`} />
                    {now && outages.map((i) => {
                        const from = x(Date.parse(i.start) / 1000);
                        const to = i.end ? x(Date.parse(i.end) / 1000) : W;
                        return <rect key={i.id} className="outage" x={from} width={Math.max(3, to - from)} height={H} />;
                    })}
                    {paths.map((s) => <path key={s.key} className="trace" data-down={s.down} d={s.d} />)}
                    {lit && <path className="trace is-lit" data-down={lit.down} d={lit.d} />}
                </svg>
                {lit && reading && (
                    <span
                        className="dot"
                        data-down={lit.down}
                        style={{ left: `${(x(reading.t) / W) * 100}%`, top: `${(y(reading.ms) / H) * 100}%` }}
                    />
                )}
            </div>
            <p className="span"><span>24 hours ago</span>{outages.length > 0 && <span className="shade">Outage</span>}<span>Now</span></p>
        </section>
    );
}
