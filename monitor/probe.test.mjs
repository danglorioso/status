import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { probe } from "./probe.mjs";

let server;
let base;
const seen = [];
before(async () => {
  server = createServer((req, res) => {
    seen.push([req.url, req.headers.upgrade ?? "page", req.headers["x-monitor-key"]]);
    if (req.url === "/feed-moved") return res.writeHead(302, { location: "/elsewhere" }).end();
    if (req.url === "/moved") return res.writeHead(308, { location: "/private" }).end();
    if (req.url === "/private") return res.writeHead(401).end('{"error":"Unauthorized"}');
    res.end("Welcome");
  });
  server.on("upgrade", (req, socket) => {
    seen.push([req.url, req.headers.upgrade, req.headers["x-monitor-key"]]);
    socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const check = async (path, options) => {
  const { state, reason } = await probe({ url: base + path, ...options });
  return [state, reason];
};

test("a page is down when it holds text a healthy reply never has", async () => {
  assert.deepEqual(await check("/", { reject: "welcome" }), ["down", "Replied, but data is missing"]);
  assert.deepEqual(await check("/", { reject: "Goodbye" }), ["up", null]);
});

test("a page is up when it holds the expected text", async () => {
  assert.deepEqual(await check("/", { expect: "welcome" }), ["up", null]);
  assert.deepEqual(await check("/", { expect: "Goodbye" }), ["down", 'Replied without the expected text "Goodbye"']);
  assert.deepEqual(await check("/private", {}), ["down", "HTTP 401"]);
});

test("a private API is up only when it gives the exact status itself", async () => {
  const signedOut = { status: 401, expect: "Unauthorized" };
  assert.deepEqual(await check("/private", signedOut), ["up", null]);
  assert.deepEqual(await check("/moved", signedOut), ["down", "HTTP 308"]);
  assert.deepEqual(await check("/", signedOut), ["down", "HTTP 200"]);
});

test("the monitor key goes only to the feeds, and never follows a redirect", async (t) => {
  process.env.MONITOR_KEY = "test-key";
  t.after(() => delete process.env.MONITOR_KEY);
  seen.length = 0;
  await probe({ url: `${base}/` });
  const result = await probe({ feeds: [`${base.replace("http", "ws")}/feed-moved`] });
  assert.deepEqual(seen, [
    ["/", "page", undefined],
    ["/feed-moved", "page", "test-key"],
    ["/feed-moved", "websocket", "test-key"],
  ]);
  assert.ok(!JSON.stringify(result).includes("test-key"));
});
