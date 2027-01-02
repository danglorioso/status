// Checks live feeds from inside Cloudflare, whose bot protection challenges the monitor itself.

const TIMEOUT_MS = 15_000;

async function checkFeed(url, fetcher, timeoutMs) {
  const started = Date.now();
  // Workers open a WebSocket by asking for an upgrade over https.
  const res = await fetcher(url.replace(/^ws/, "http"), {
    headers: { upgrade: "websocket", "user-agent": "danglorioso-status" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (res.headers.get("cf-mitigated") === "challenge") return { state: "blocked" };
  const socket = res.webSocket;
  if (!socket) throw new Error(`HTTP ${res.status}`);

  let timer;
  try {
    // A feed is only up if it sends a message.
    await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error("Connected, but no data arrived")), timeoutMs);
      socket.addEventListener("message", resolve);
      socket.addEventListener("close", () => reject(new Error("Feed closed the connection")));
      socket.addEventListener("error", () => reject(new Error("Feed failed")));
      socket.accept();
    });
  } finally {
    clearTimeout(timer);
    try { socket.close(); } catch { /* already closed */ }
  }
  return { state: "up", ms: Date.now() - started };
}

async function confirmed(url, fetcher, { attempts = 3, waitMs = 15_000, timeoutMs = TIMEOUT_MS }) {
  for (let n = 1; ; n++) {
    try {
      return await checkFeed(url, fetcher, timeoutMs);
    } catch (error) {
      // Worker logs are private, so this is the one place that names the feed.
      console.error(`${url} attempt ${n}: ${error.message}`);
      if (n >= attempts) return { state: "down" };
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}

/** One result for all feeds: "up <ms>", "down" or "blocked". It is published, so it never says which feed. */
export async function checkFeeds(urls, fetcher = (...args) => fetch(...args), options = {}) {
  const results = await Promise.all(urls.map((url) => confirmed(url, fetcher, options)));
  for (const state of ["down", "blocked"]) if (results.some((r) => r.state === state)) return state;
  return `up ${Math.max(...results.map((r) => r.ms))}`;
}
