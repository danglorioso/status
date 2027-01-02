// Starts the Monitor workflow on time, because GitHub's own scheduler can be late or skip runs,
// and hands it the state of the live feeds, which only Cloudflare can check.
import { projects } from "../src/app/data/projects.ts";
import { checkFeeds } from "./feeds.mjs";

const URL = "https://api.github.com/repos/danglorioso/status/actions/workflows/monitor.yml/dispatches";
const urls = projects.filter((p) => !p.comingSoon && !p.disabled).flatMap((p) => p.check?.feeds ?? []);

export default {
  async scheduled(_event, env) {
    const inputs = urls.length ? { feeds: await checkFeeds(urls) } : {};
    const res = await fetch(URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.GITHUB_TOKEN}`,
        accept: "application/vnd.github+json",
        "user-agent": "danglorioso-status",
      },
      body: JSON.stringify({ ref: "main", inputs }),
    });
    if (!res.ok) throw new Error(`GitHub answered HTTP ${res.status}`);
  },
};
