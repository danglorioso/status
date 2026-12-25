"use client";

import { memo, useMemo } from "react";
import type { Project } from "../data/projects";
import { axisTop, buckets, condense, linePath, timed, uptime, type Monitor, type Range } from "../lib/status";
import Bars from "./Bars";
import { lampLabel, type Lamp } from "./MissionControl";

interface SystemCardProps {
    project: Project;
    lamp: Lamp;
    monitor?: Monitor;
    range: Range;
    now: number | null;
    lit: boolean;
    onFocus: (key: string | null) => void;
    onOpen: (project: Project) => void;
}

function SystemCard({ project, lamp, monitor, range, now, lit, onFocus, onOpen }: SystemCardProps) {
    const { bars, percent, spark } = useMemo(() => {
        if (!now) return { bars: [], percent: null, spark: "" };
        const all = buckets(monitor, range, now);
        const points = timed(monitor);
        const top = Math.max(1000, axisTop(Math.max(0, ...points.map((p) => p.ms))));
        return { bars: condense(all, range === "24h" ? 2 : 3), percent: uptime(all), spark: linePath(points, now, top, 200, 30) };
    }, [monitor, range, now]);

    return (
        <article
            className="card"
            data-state={lamp}
            data-lit={lit}
            onClick={() => onOpen(project)}
            onPointerEnter={() => onFocus(project.key)}
            onPointerLeave={() => onFocus(null)}
        >
            <h3>
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onOpen(project);
                    }}
                    onFocus={() => onFocus(project.key)}
                    onBlur={() => onFocus(null)}
                >
                    {project.short}
                </button>
            </h3>
            <p className="reading">
                <span className="state">{lamp === "up" && monitor?.ms ? `Go, ${monitor.ms} ms` : lampLabel(lamp)}</span>
                <span>{percent}</span>
            </p>
            {lamp !== "planned" && (
                <>
                    <svg viewBox="0 0 200 30" preserveAspectRatio="none" aria-hidden="true"><path d={spark} /></svg>
                    <Bars name={project.short} list={bars} />
                </>
            )}
        </article>
    );
}

export default memo(SystemCard);
