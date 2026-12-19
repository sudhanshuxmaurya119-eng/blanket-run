import http from "node:http";
import { route } from "./router.mjs";
const port = Number(process.env.PORT || 3000);
http
  .createServer(async (req, res) => {
    let body = "";
    try {
      for await (const chunk of req) {
        body += chunk;
        if (Buffer.byteLength(body) > 8192) {
          res.writeHead(413, { "Content-Type": "application/json" });
          return res.end(JSON.stringify({ error: "Request too large." }));
        }
      }
      const url = new URL(req.url, "http://localhost");
      const result = await route({
        method: req.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        headers: req.headers,
        body,
      });
      res.writeHead(result.statusCode, result.headers);
      res.end(
        result.isBase64Encoded
          ? Buffer.from(result.body, "base64")
          : result.body,
      );
    } catch {
      res.writeHead(500);
      res.end("Request failed");
    }
  })
  .listen(port, "127.0.0.1", () =>
    console.log(`Blanket Run: http://127.0.0.1:${port}`),
  );
