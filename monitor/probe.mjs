// One check of one project, from the outside, the way a visitor would reach it.

const USER_AGENT = "danglorioso-status/2.0 (+https://status.danglorioso.com)";
const TIMEOUT_MS = 15_000;
const SLOW_MS = 5_000;

const down = (reason, ms = null) => ({ state: "down", ms, reason });
const isChallenge = (res) => res.headers.get("cf-mitigated") === "challenge";

function describe(error) {
  if (error.name === "TimeoutError") return `No response within ${TIMEOUT_MS / 1000} seconds`;
  const code = error.cause?.code ?? error.code;
  if (code === "ENOTFOUND") return "Domain does not resolve";
  if (code?.includes("CERT") || code?.includes("TLS")) return `TLS certificate problem (${code})`;
  return `Connection failed${code ? ` (${code})` : ""}`;
}

/** Lets Cloudflare recognise the monitor at the feeds. Secret, so it is sent nowhere else and never logged. */
const feedHeaders = () => ({
  "user-agent": USER_AGENT,
  ...(process.env.MONITOR_KEY && { "x-monitor-key": process.env.MONITOR_KEY }),
});

async function get(url, redirect = "follow", headers = {}) {
  const started = performance.now();
  const res = await fetch(url, {
    headers: { "user-agent": USER_AGENT, "cache-control": "no-cache", ...headers },
    redirect,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await res.text();
  return { res, body, ms: Math.round(performance.now() - started) };
}

async function probeHttp({ url, asset, expect, reject, status }) {
  let reply = await get(url, status ? "manual" : "follow");
  if (isChallenge(reply.res)) {
    // Cloudflare answered instead of the site. An image it leaves open still shows whether
    // the site is being served, and the changing query keeps the reply out of its cache.
    if (!asset) return { state: "blocked", ms: null, reason: "Automated checks are blocked" };
    const image = new URL(asset, url);
    image.searchParams.set("check", Date.now());
    reply = await get(image);
    if (isChallenge(reply.res)) return { state: "blocked", ms: null, reason: "Automated checks are blocked" };
    if (reply.res.ok && !reply.res.headers.get("content-type")?.startsWith("image/")) {
      return down("Site files are not loading", reply.ms);
    }
    expect = null;
    reject = null;
    status = null;
  }
  const { res, body, ms } = reply;
  if (status ? res.status !== status : !res.ok) return down(`HTTP ${res.status}`, ms);
  if (expect && !body.toLowerCase().includes(expect.toLowerCase())) {
    return down(`Replied without the expected text ${JSON.stringify(expect)}`, ms);
  }
  if (reject && body.toLowerCase().includes(reject.toLowerCase())) return down("Replied, but data is missing", ms);
  return ms > SLOW_MS ? { state: "slow", ms, reason: `Took ${(ms / 1000).toFixed(1)} seconds` } : { state: "up", ms, reason: null };
}

/** A live feed is only up if it sends a message. */
async function probeFeed(url) {
  // A followed redirect would carry the key to wherever it leads.
  const { res } = await get(url.replace(/^ws/, "http"), "manual", feedHeaders());
  if (isChallenge(res)) return { state: "blocked", ms: null, reason: "Automated checks are blocked" };
  if (res.status >= 500) return down(`HTTP ${res.status}`);

  return new Promise((resolve) => {
    const started = performance.now();
    const socket = new WebSocket(url, { headers: feedHeaders() });
    let opened = false;
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (opened) socket.close();
      resolve(result);
    };
    const timer = setTimeout(
      () => finish(down(opened ? "Connected, but no data arrived" : "Connection timed out")),
      TIMEOUT_MS,
    );
    socket.addEventListener("open", () => { opened = true; });
    socket.addEventListener("message", () => finish({ state: "up", ms: Math.round(performance.now() - started), reason: null }));
    socket.addEventListener("error", () => finish(down("Feed refused the connection")));
    socket.addEventListener("close", () => finish(down("Feed closed the connection")));
  });
}

/**
 * Reports a group as one system. Which member failed goes only in `detail`, which is used in the
 * private alert and must never be logged or published.
 */
async function probeFeeds(urls) {
  const results = await Promise.all(urls.map((url) => probeFeed(url).catch(() => down("Unreachable"))));
  const detail = results
    .flatMap((r, n) => (r.state === "down" ? [`${new URL(urls[n]).hostname.split(".")[0].toUpperCase()} (${r.reason})`] : []))
    .join(", ");
  if (detail) return { ...down("One or more receivers are down"), detail };
  if (results.some((r) => r.state === "blocked")) return { state: "blocked", ms: null, reason: "Automated checks are blocked" };
  return { state: "up", ms: Math.max(...results.map((r) => r.ms)), reason: null };
}

export async function probe(check) {
  try {
    return check.feeds ? await probeFeeds(check.feeds) : await probeHttp(check);
  } catch (error) {
    return down(describe(error));
  }
}

/** Anything other than a clean pass is retried, so a single blip never counts as an outage. */
export async function confirmedProbe(check, { attempts = 3, waitMs = 15_000 } = {}) {
  const at = new Date().toISOString();
  let result;
  for (let n = 1; n <= attempts; n++) {
    result = await probe(check);
    if (result.state === "up" || result.state === "blocked") break;
    if (n < attempts) await new Promise((r) => setTimeout(r, waitMs));
  }
  return { ...result, at };
}

/** False when the checker itself has no network, in which case its results mean nothing. */
export async function hasNetwork() {
  const controls = ["https://www.google.com/generate_204", "https://api.github.com/zen", "https://1.1.1.1/cdn-cgi/trace"];
  const replies = await Promise.allSettled(controls.map((u) => fetch(u, { signal: AbortSignal.timeout(TIMEOUT_MS) })));
  return replies.some((r) => r.status === "fulfilled");
}
