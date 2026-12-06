// Project Orbit – Download-Weiterleitung und Sterne-Bewertung (Cloudflare Worker)
//
// POST /downloaded      -> merkt vor, dass auf der Website ein Download geklickt wurde
// GET  /rating         -> { count, average, mine, canRate }
// POST /rating {stars}  -> gibt/ändert die eigene Stimme (1–5); nur nach einem Download
//
// Gespeichert werden pro Internetanschluss nur ein gekürzter, gesalzener Hash
// der IP-Adresse (16 Hex-Zeichen), ob über diese Seite heruntergeladen wurde
// (verfällt nach 365 Tagen) und die Sternzahl. Die IP selbst wird nicht
// gespeichert. Das Salz liegt als Secret SALT im Worker.

const ORIGINS = [
  "https://bossxbaby.github.io",
  "https://projectorbit-dev.github.io",
  "http://localhost:8765",
  "http://127.0.0.1:8765",
];

const DOWNLOAD_TTL = 365 * 24 * 60 * 60;

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const allowed = ORIGINS.includes(origin);
    const cors = {
      "Access-Control-Allow-Origin": allowed ? origin : ORIGINS[0],
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    };

    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const url = new URL(req.url);
    const id = await voterId(req, env);

    // Download-Klick auf der Website vormerken (per navigator.sendBeacon)
    if (url.pathname === "/downloaded" && req.method === "POST") {
      if (!allowed) return json({ error: "forbidden" }, 403, cors);
      await env.RATINGS.put("d:" + id, "1", { expirationTtl: DOWNLOAD_TTL });
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname !== "/rating") return json({ error: "not_found" }, 404, cors);

    if (req.method === "GET") {
      const [agg, mine, downloaded] = await Promise.all([
        readAgg(env),
        env.RATINGS.get("v:" + id),
        env.RATINGS.get("d:" + id),
      ]);
      return json({ ...summary(agg), mine: Number(mine) || 0, canRate: !!downloaded }, 200, { ...cors, "Cache-Control": "no-store" });
    }

    if (req.method === "POST") {
      if (!allowed) return json({ error: "forbidden" }, 403, cors);
      let stars;
      try { stars = (await req.json()).stars; } catch { /* ungültiger Body */ }
      if (!Number.isInteger(stars) || stars < 1 || stars > 5) return json({ error: "invalid" }, 400, cors);

      if (!(await env.RATINGS.get("d:" + id))) return json({ error: "download_required" }, 403, cors);

      const prev = Number(await env.RATINGS.get("v:" + id)) || 0;
      const agg = await readAgg(env);
      if (prev) agg.dist[prev - 1] = Math.max(0, agg.dist[prev - 1] - 1);
      agg.dist[stars - 1] += 1;

      await env.RATINGS.put("v:" + id, String(stars));
      await env.RATINGS.put("agg", JSON.stringify(agg));
      return json({ ...summary(agg), mine: stars, canRate: true }, 200, { ...cors, "Cache-Control": "no-store" });
    }

    return json({ error: "method" }, 405, cors);
  },
};

async function voterId(req, env) {
  const ip = req.headers.get("CF-Connecting-IP") || "unknown";
  const data = new TextEncoder().encode(ip + "|" + (env.SALT || ""));
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function readAgg(env) {
  try {
    const agg = JSON.parse(await env.RATINGS.get("agg"));
    if (agg && Array.isArray(agg.dist) && agg.dist.length === 5) return agg;
  } catch { /* noch keine Daten */ }
  return { dist: [0, 0, 0, 0, 0] };
}

function summary(agg) {
  const count = agg.dist.reduce((a, b) => a + b, 0);
  const sum = agg.dist.reduce((a, n, i) => a + n * (i + 1), 0);
  return { count, average: count ? Math.round((sum / count) * 10) / 10 : 0 };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}
