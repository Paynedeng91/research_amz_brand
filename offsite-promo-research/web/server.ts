import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { researchBrand } from "../bot/lib/research";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT ?? "4780");
const host = process.env.HOST ?? "127.0.0.1";
const basePath = "/promo";

const hits = new Map<string, number[]>();

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

function send(res: ServerResponse, status: number, body: string, type: string): void {
  res.writeHead(status, {
    "content-type": type,
    "cache-control": "no-store",
  });
  res.end(body);
}

function clientIp(req: IncomingMessage): string {
  const remote = req.socket.remoteAddress ?? "unknown";
  if (remote === "127.0.0.1" || remote === "::1" || remote === ":ffff:127.0.0.1") {
    const forwarded = req.headers["x-forwarded-for"];
    const first = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0];
    const ip = first?.trim();
    if (ip) return ip;
  }
  return remote;
}

function stripBase(pathname: string): string {
  if (pathname === basePath || pathname === `${basePath}/`) return "/";
  if (pathname.startsWith(`${basePath}/`)) return pathname.slice(basePath.length) || "/";
  return pathname;
}

function allow(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((stamp) => now - stamp < 60_000);
  if (recent.length >= 8) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > 8_000) throw new Error("请求过大。");
    chunks.push(buf);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function serveStatic(pathname: string, res: ServerResponse): Promise<void> {
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const resolved = normalize(join(root, relative));
  if (!resolved.startsWith(root)) {
    send(res, 400, "Bad request", "text/plain; charset=utf-8");
    return;
  }
  try {
    const body = await readFile(resolved);
    send(res, 200, body.toString("utf8"), types[extname(resolved)] ?? "application/octet-stream");
  } catch {
    send(res, 404, "未找到页面", "text/plain; charset=utf-8");
  }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${host}:${port}`);
    if (req.method === "GET" && url.pathname === basePath) {
      res.writeHead(302, { location: `${basePath}/`, "cache-control": "no-store" });
      res.end();
      return;
    }
    const pathname = stripBase(url.pathname);
    if (req.method === "GET" && pathname === "/api/health") {
      send(res, 200, JSON.stringify({ ok: true }), "application/json; charset=utf-8");
      return;
    }
    if (req.method === "POST" && pathname === "/api/research") {
      if (!allow(clientIp(req))) {
        send(
          res,
          429,
          JSON.stringify({ error: "检索过于频繁，请稍后再试。" }),
          "application/json; charset=utf-8",
        );
        return;
      }
      const raw = await readBody(req);
      let payload: { brand?: string; asin?: string; sku?: string; promoCode?: string };
      try {
        payload = JSON.parse(raw) as typeof payload;
      } catch {
        send(res, 400, JSON.stringify({ error: "请求格式无效。" }), "application/json; charset=utf-8");
        return;
      }
      try {
        const report = await researchBrand({
          brand: payload.brand ?? "",
          asin: payload.asin,
          sku: payload.sku,
          promoCode: payload.promoCode,
        });
        send(res, 200, JSON.stringify(report), "application/json; charset=utf-8");
      } catch (error) {
        const message = error instanceof Error ? error.message : "检索失败。";
        send(res, 400, JSON.stringify({ error: message }), "application/json; charset=utf-8");
      }
      return;
    }
    if (req.method === "GET") {
      await serveStatic(pathname, res);
      return;
    }
    send(res, 405, "Method not allowed", "text/plain; charset=utf-8");
  } catch {
    send(res, 500, JSON.stringify({ error: "服务器出错。" }), "application/json; charset=utf-8");
  }
});

server.listen(port, host, () => {
  console.log(`dashboard http://${host}:${port}/`);
  console.log(`dashboard http://${host}:${port}${basePath}/`);
});
