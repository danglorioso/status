// Starts the Monitor workflow on time, because GitHub's own scheduler can be late or skip runs.
const URL = "https://api.github.com/repos/danglorioso/status/actions/workflows/monitor.yml/dispatches";

export default {
  async scheduled(_event, env) {
    const res = await fetch(URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.GITHUB_TOKEN}`,
        accept: "application/vnd.github+json",
        "user-agent": "danglorioso-status",
      },
      body: JSON.stringify({ ref: "main" }),
    });
    if (!res.ok) throw new Error(`GitHub answered HTTP ${res.status}`);
  },
};
