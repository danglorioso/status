"use client";

import { useState, type CSSProperties } from "react";
import { uptime, type Bucket } from "../lib/status";

function describe(b: Bucket): string {
    const total = b.good + b.down;
    if (!total) return b.blocked ? "Couldn't verify" : "No checks";
    if (total === 1) return b.down ? "Check failed" : b.slow ? "Check was slow" : "Check passed";
    if (b.down) return `${b.down} of ${total} checks failed`;
    return b.slow ? `${b.slow} of ${total} checks were slow` : `All ${total} checks passed`;
}

function kind(b: Bucket): string {
    const total = b.good + b.down;
    if (!total) return b.blocked ? "blocked" : "none";
    if (b.down >= total / 2) return "down";
    // Any failure shows. One slow reply among a day of checks is noise.
    return b.down || b.slow >= total / 10 ? "warn" : "good";
}

export default function Bars({ name, list }: { name: string; list: Bucket[] }) {
    const [active, setActive] = useState<number | null>(null);
    const percent = uptime(list);
    const hovered = active === null ? undefined : list[active];

    return (
        <div
            className="bars"
            role="img"
            aria-label={percent ? `${name}: ${percent} of checks passed` : `${name}: no conclusive checks`}
            onPointerMove={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                const i = Math.floor(((e.clientX - box.left) / box.width) * list.length);
                setActive(Math.min(list.length - 1, Math.max(0, i)));
            }}
            onPointerLeave={() => setActive(null)}
        >
            {list.map((b, i) => <span key={i} className="bar" data-kind={kind(b)} />)}
            {hovered && active !== null && (
                <span className="tip" style={{ "--x": `${((active + 0.5) / list.length) * 100}%` } as CSSProperties}>
                    <strong>{describe(hovered)}</strong>
                    <span>{hovered.label}</span>
                    {hovered.msCount > 0 && (
                        <span>{Math.round(hovered.msTotal / hovered.msCount).toLocaleString("en-US")} ms average</span>
                    )}
                </span>
            )}
        </div>
    );
}
