"use client";

import { useState } from "react";
import { uptime, type Bucket } from "../lib/status";

function describe(b: Bucket): string {
    const total = b.good + b.down;
    if (total) return b.down ? `${b.down} of ${total} checks failed` : `All ${total} checks passed`;
    return b.blocked ? "Couldn't verify" : "No checks";
}

function Bar({ bucket }: { bucket: Bucket }) {
    const total = bucket.good + bucket.down;
    if (!total) return <span className="bar" data-kind={bucket.blocked ? "blocked" : "none"} />;
    // A brief outage still has to be visible, so its share never draws below 40%.
    const share = bucket.down ? Math.max(40, (bucket.down / total) * 100) : 0;
    return (
        <span className="bar" data-kind="good">
            {share > 0 && <span className="bar-down" style={{ height: `${share}%` }} />}
        </span>
    );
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
            {list.map((b, i) => <Bar key={i} bucket={b} />)}
            {hovered && (
                <span className="tip">
                    <strong>{describe(hovered)}</strong>
                    <span>{hovered.label}</span>
                    {hovered.ms !== null && <span>{hovered.ms} ms average</span>}
                </span>
            )}
        </div>
    );
}
