"use client";

import { useEffect, useRef } from "react";
import type { Project } from "../data/projects";
import { buckets, dateTime, duration, timed, uptime, type Monitor } from "../lib/status";
import Bars from "./Bars";
import Latency from "./Latency";
import { lampLabel, type Lamp } from "./MissionControl";

interface DetailProps {
    project: Project;
    lamp: Lamp;
    monitor?: Monitor;
    now: number;
    onClose: () => void;
}

export default function Detail({ project, lamp, monitor, now, onClose }: DetailProps) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        ref.current?.showModal();
    }, []);

    const quarter = buckets(monitor, "90d", now);
    const days = quarter.filter((b) => b.good + b.down + b.blocked > 0).reverse();

    return (
        <dialog
            ref={ref}
            className="detail"
            aria-labelledby="detail-name"
            onClose={onClose}
            onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
        >
            <div className="detail-body">
                <div className="detail-head">
                    <h2 id="detail-name">{project.name}</h2>
                    <button type="button" onClick={() => ref.current?.close()}>Close</button>
                </div>

                <p className="detail-state" data-state={lamp}>
                    <strong>{lampLabel(lamp)}</strong>
                    {monitor && <span>for {duration(now - Date.parse(monitor.since))}</span>}
                </p>
                {monitor?.reason && (
                    <p className="reason">
                        {monitor.reason}.
                        {lamp === "blocked" && " Its real state is unknown."}
                    </p>
                )}

                <p>{project.description}</p>

                {project.links && (
                    <ul className="links">
                        {project.links.map((l) => (
                            <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a></li>
                        ))}
                    </ul>
                )}

                {monitor && lamp !== "blocked" && (
                    <>
                        <dl className="figures">
                            <div><dt>Last 24 hours</dt><dd>{uptime(buckets(monitor, "24h", now)) ?? "No data"}</dd></div>
                            <div><dt>Last 90 days</dt><dd>{uptime(days) ?? "No data"}</dd></div>
                            <div><dt>Last checked</dt><dd>{dateTime(monitor.checkedAt)}</dd></div>
                        </dl>
                        <div>
                            <p className="caption"><span>Uptime by day</span><span>90 days ago to today</span></p>
                            <Bars name={project.short} list={quarter} />
                        </div>
                        <Latency points={timed(monitor)} now={now} />
                    </>
                )}

                {days.length > 0 && (
                    <details>
                        <summary>Daily figures</summary>
                        <table>
                            <thead><tr><th>Day (UTC)</th><th>Uptime</th><th>Failed checks</th><th>Response</th></tr></thead>
                            <tbody>
                                {days.map((d) => (
                                    <tr key={d.label}>
                                        <td>{d.label}</td>
                                        <td>{uptime([d]) ?? "Can't verify"}</td>
                                        <td>{d.down}</td>
                                        <td>{d.ms === null ? "None" : `${d.ms} ms`}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </details>
                )}
            </div>
        </dialog>
    );
}
