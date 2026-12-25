"use client";

import { useState } from "react";
import { DAY_S, axisTop, clock, linePath, type Point } from "../lib/status";

const W = 480;
const H = 140;
export default function Latency({ points, now }: { points: Point[]; now: number }) {
    const [active, setActive] = useState<number | null>(null);
    if (points.length < 2) return <p className="empty">Response times appear after a few checks.</p>;

    const top = axisTop(Math.max(...points.map((p) => p.ms)));
    const start = now / 1000 - DAY_S;
    const x = (t: number) => Math.max(0, ((t - start) / DAY_S) * W);
    const y = (ms: number) => H - (ms / top) * H;
    const path = linePath(points, now, top, W, H);
    const shown = points[Math.min(active ?? points.length - 1, points.length - 1)];

    const step = (by: number) =>
        setActive((i) => Math.min(points.length - 1, Math.max(0, (i ?? points.length - 1) + by)));

    return (
        <figure className="latency">
            <figcaption>
                Response time, last 24 hours
                <span aria-live="polite"><strong>{shown.ms} ms</strong> at {clock(shown.t * 1000)}</span>
            </figcaption>
            <div className="plot">
                <span className="tick" style={{ top: 0 }}>{top.toLocaleString("en-US")} ms</span>
                <span className="tick" style={{ top: "100%" }}>0</span>
                <svg
                    viewBox={`0 0 ${W} ${H}`}
                    preserveAspectRatio="none"
                    tabIndex={0}
                    role="img"
                    aria-label="Response time chart. Use the left and right arrow keys to read each check."
                    onPointerMove={(e) => {
                        const box = e.currentTarget.getBoundingClientRect();
                        const t = start + ((e.clientX - box.left) / box.width) * DAY_S;
                        setActive(points.reduce((best, p, i) => (Math.abs(p.t - t) < Math.abs(points[best].t - t) ? i : best), 0));
                    }}
                    onPointerLeave={() => setActive(null)}
                    onKeyDown={(e) => {
                        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                        e.preventDefault();
                        step(e.key === "ArrowLeft" ? -1 : 1);
                    }}
                >
                    <path className="grid" d={`M0 0H${W}M0 ${H / 2}H${W}M0 ${H}H${W}`} />
                    {active !== null && <path className="cross" d={`M${x(shown.t)} 0V${H}`} />}
                    <path className="line" d={path} />
                </svg>
                <span className="dot" style={{ left: `${(x(shown.t) / W) * 100}%`, top: `${(y(shown.ms) / H) * 100}%` }} />
            </div>
        </figure>
    );
}
