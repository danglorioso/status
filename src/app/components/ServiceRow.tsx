"use client";

import { memo, useMemo } from "react";
import type { Project } from "../data/projects";
import { buckets, condense, duration, uptime, type Monitor, type Range } from "../lib/status";
import Bars from "./Bars";
import { lampLabel, type Lamp } from "./MissionControl";

interface ServiceRowProps {
    project: Project;
    lamp: Lamp;
    monitor?: Monitor;
    range: Range;
    now: number | null;
}

function ServiceRow({ project, lamp, monitor, range, now }: ServiceRowProps) {
    const { bars, percent } = useMemo(() => {
        if (!now) return { bars: [], percent: null };
        const all = buckets(monitor, range, now);
        return { bars: range === "24h" ? all : condense(all, 2), percent: uptime(all) };
    }, [monitor, range, now]);

    const planned = lamp === "planned";
    const downFor = lamp === "down" && monitor && now ? ` for ${duration(now - Date.parse(monitor.since))}` : "";

    const ms = (lamp === "up" || lamp === "slow") && monitor?.ms ? `, ${monitor.ms.toLocaleString("en-US")} ms` : "";

    return (
        <li className="service" data-state={lamp}>
            <div>
                <h3>
                    {planned ? project.short : (
                        <a href={project.url} target="_blank" rel="noopener noreferrer">{project.short}</a>
                    )}
                </h3>
                <p className="state">{lampLabel(lamp)}{downFor}{ms}</p>
            </div>
            {!planned && (
                <>
                    <Bars name={project.short} list={bars} />
                    <p className="percent">{percent ?? "No data"}</p>
                </>
            )}
        </li>
    );
}

export default memo(ServiceRow);
