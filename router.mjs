import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { state, reserve, transition, problem } from "./db.mjs";
import { planDispatch } from "./planner.mjs";
import { dispatch } from "./dispatch.mjs";
import { confirmReport } from "./reports.mjs";
import { authenticate, authConfig, requireRole } from "./auth.mjs";
import { intake, registerVolunteer } from "./operations.mjs";

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
};
const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Content-Security-Policy":
    "default-src 'self'; connect-src 'self' https://cognito-idp.ap-south-1.amazonaws.com; img-src 'self' data: https://tile.openstreetmap.org; style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
};
function asset(path) {
  if (path === "/") return "index.html";
  if (
    /^\/[\w-]+\.(js|css)$/.test(path) ||
    /^\/(modules|vendor)\/[\w.-]+\.(js|css)$/.test(path) ||
    /^\/vendor\/images\/[\w-]+\.png$/.test(path)
  )
    return path.slice(1);
  return null;
}
export async function route({
  method,
  path,
  query = {},
  headers: incoming = {},
  body = "",
}) {
  const requestId = randomUUID(),
    responseHeaders = { ...headers, "X-Request-Id": requestId };
  const json = (statusCode, value) => ({
    statusCode,
    headers: { ...responseHeaders, "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
  try {
    if (method === "GET" && asset(path)) {
      const file = asset(path),
        ext = file.slice(file.lastIndexOf("."));
      try {
        const value = await readFile(
          new URL(`public/${file}`, import.meta.url),
        );
        return {
          statusCode: 200,
          headers: { ...responseHeaders, "Content-Type": types[ext] },
          body:
            ext === ".png" ? value.toString("base64") : value.toString("utf8"),
          ...(ext === ".png" ? { isBase64Encoded: true } : {}),
        };
      } catch (e) {
        if (e.code === "ENOENT")
          return json(404, { error: "Asset not found.", requestId });
        throw e;
      }
    }
    if (method === "GET" && path === "/api/auth/config")
      return json(200, authConfig());
    if (method === "GET" && path === "/api/me")
      return json(200, await authenticate(incoming));
    if (method === "GET" && path === "/api/state")
      return json(200, await state());
    if (method === "GET" && ["/api/analytics", "/api/impact"].includes(path)) {
      const snapshot = await state();
      return json(200, {
        ...snapshot.analytics,
        generatedAt: snapshot.fetchedAt,
        dataSource: "fictional-demo",
        version: "2.0",
      });
    }
    if (method === "GET" && path === "/api/plan") {
      const snapshot = await state();
      let result;
      try {
        result = planDispatch(snapshot, {
          capacity: Number(query.capacity || 20),
          minutes: Number(query.minutes || 60),
          item: query.item || "Blankets",
          maxStops: Number(query.maxStops || 6),
        });
      } catch (e) {
        throw problem(e.message);
      }
      return json(200, result);
    }
    if (method !== "POST") return json(404, { error: "Not found.", requestId });
    const origin = incoming.origin,
      host = incoming.host;
    if (
      origin &&
      (!host || ![`http://${host}`, `https://${host}`].includes(origin))
    )
      throw problem("Origin not allowed.", 403);
    const actor = await authenticate(incoming);
    if (!incoming["content-type"]?.startsWith("application/json"))
      throw problem("JSON body required.", 415);
    if (Buffer.byteLength(body) > 8192)
      throw problem("Request too large.", 413);
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      throw problem("Invalid JSON.");
    }
    if (!data || Array.isArray(data) || typeof data !== "object")
      throw problem("JSON object required.");
    if (path === "/api/profile")
      return json(200, await registerVolunteer(data, actor));
    if (path === "/api/inventory/intake")
      return json(201, await intake(data, actor));
    if (["/api/reserve", "/api/dispatch"].includes(path)) {
      requireRole(actor, "coordinator");
      if (data.assignedTo) {
        const volunteer = (await state()).volunteers.find(
          (v) => v.subject === data.assignedTo,
        );
        if (!volunteer)
          throw problem("Choose a registered volunteer identity.");
        const quantity =
          path === "/api/dispatch"
            ? data.expectedPlan?.quantity
            : data.quantity;
        if (!Number.isInteger(quantity) || quantity > volunteer.capacity)
          throw problem(
            "This run exceeds the volunteer’s registered carrying capacity. Generate a smaller plan.",
          );
      }
      return json(
        201,
        await (path === "/api/reserve" ? reserve : dispatch)(data, actor),
      );
    }
    if (path === "/api/reports") {
      if (actor.role === "shelter") {
        if (!actor.shelterIds.includes(data.entityId))
          throw problem("You can only update your own shelter.", 403);
      } else requireRole(actor, "coordinator");
      return json(201, await confirmReport(data, actor));
    }
    const match = path.match(
      /^\/api\/reservations\/([\w-]+)\/(accept|pickup|deliver|receive|cancel|return)$/,
    );
    if (match) return json(200, await transition(match[1], match[2], actor));
    return json(404, { error: "Not found.", requestId });
  } catch (e) {
    if (!e.status)
      console.error(
        JSON.stringify({ level: "error", requestId, path, error: e.name }),
      );
    return json(e.status || 503, {
      error: e.status
        ? e.message
        : "The service is temporarily unavailable. Retry after refreshing.",
      requestId,
    });
  }
}
