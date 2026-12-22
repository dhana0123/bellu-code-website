// Records the API responses the bellu-code-next web app makes, so the landing page can show the real app
// with static data. Serves the built app from APP_DIST and forwards /api to a running `bellu serve`;
// each GET response is saved under public/app/fixtures/. Run, open the pages, then stop it.
//   APP_DIST=../bellu-code-next/web/packages/app/dist BELLU_URL=http://127.0.0.1:4097 node scripts/record-app-fixtures.mjs
import http from "node:http";
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const DIST = resolve(process.env.APP_DIST ?? "../bellu-code-next/web/packages/app/dist");
const TARGET = new URL(process.env.BELLU_URL ?? "http://127.0.0.1:4097");
const OUT = resolve("public/app/fixtures");
const PORT = Number(process.env.PORT ?? 4199);
mkdirSync(OUT, { recursive: true });

export const fixtureName = (path, search) =>
  (path.replace(/^\/api\//, "").replace(/[^a-zA-Z0-9]+/g, "_") + (search ? "__" + search.replace(/[^a-zA-Z0-9]+/g, "_") : "")).slice(0, 180) + ".json";

const TYPES = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json" };

http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    if (url.pathname.startsWith("/api/")) {
      const streaming = url.pathname === "/api/event" || url.pathname.endsWith("/events");
      const upstream = http.request(
        { host: TARGET.hostname, port: TARGET.port, path: req.url, method: req.method, headers: { ...req.headers, host: TARGET.host } },
        (up) => {
          res.writeHead(up.statusCode ?? 502, up.headers);
          if (streaming || req.method !== "GET") return up.pipe(res);
          const chunks = [];
          up.on("data", (c) => chunks.push(c));
          up.on("end", () => {
            const body = Buffer.concat(chunks);
            res.end(body);
            const name = fixtureName(url.pathname, url.search.slice(1));
            writeFileSync(join(OUT, name), JSON.stringify({ status: up.statusCode, body: body.toString("utf8") }));
            console.log("saved", up.statusCode, req.url, "->", name);
          });
        },
      );
      req.pipe(upstream);
      upstream.on("error", () => res.writeHead(502).end());
      return;
    }
    let file = join(DIST, url.pathname);
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, "index.html");
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  })
  .listen(PORT, "127.0.0.1", () => console.log(`recording on http://127.0.0.1:${PORT}`));
