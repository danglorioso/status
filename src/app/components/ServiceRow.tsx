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
    /** True until the first data arrives. */
    loading: boolean;
}

function ServiceRow({ project, lamp, monitor, range, now, loading }: ServiceRowProps) {
    const every = project.check?.every;
    const { bars, percent } = useMemo(() => {
        if (!now) return { bars: [], percent: null };
        const all = buckets(monitor, range, now);
        // A bar covers half an hour, or an hour when checks are that far apart.
        const joined = range === "90d" || (every ?? 0) > 30;
        return { bars: joined ? condense(all, 2) : all, percent: uptime(all) };
    }, [monitor, range, now, every]);

    const planned = lamp === "planned";
    const downFor = lamp === "down" && monitor && now ? ` for ${duration(now - Date.parse(monitor.since))}` : "";

    const ms = (lamp === "up" || lamp === "slow") && monitor?.ms ? `, ${monitor.ms.toLocaleString("en-US")} ms` : "";

    const Heading = project.part ? "h4" : "h3";

    return (
        <li className="service" data-state={lamp}>
            <div>
                <Heading>
                    {project.part ?? (planned ? project.short : (
                        <a href={project.url} target="_blank" rel="noopener noreferrer">{project.short}</a>
                    ))}
                </Heading>
                {loading && !planned ? (
                    <p className="loading-state" aria-hidden="true"><span className="skeleton" /></p>
                ) : (
                    <p className="state">{lampLabel(lamp)}{downFor}{ms}</p>
                )}
            </div>
            {!planned && loading && (
                <>
                    <div className="bars is-loading" aria-hidden="true">
                        {Array.from({ length: (every ?? 0) > 30 ? 24 : 48 }, (_, i) => <span key={i} className="bar" />)}
                    </div>
                    <p className="percent" aria-hidden="true"><span className="skeleton" /></p>
                </>
            )}
            {!planned && !loading && (
                <>
                    <Bars name={project.short} list={bars} />
                    <p className="percent">{monitor && (percent ?? "No data")}</p>
                </>
            )}
        </li>
    );
}

export default memo(ServiceRow);
